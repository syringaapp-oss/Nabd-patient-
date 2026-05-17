"""
Backend test for Round-3 LABS module + Pharmacy/Care regression smoke tests.
Target: https://flutter-pharmacy.preview.emergentagent.com/api/v2 (FastAPI proxy → NestJS 8002).
"""
import os
import sys
import json
import requests
from datetime import datetime, timezone, timedelta

BASE = os.environ.get("BACKEND_URL", "https://flutter-pharmacy.preview.emergentagent.com") + "/api/v2"
PATIENT_PHONE = "+966509999999"
PATIENT_PASSWORD = "Test@123"

results = []
def record(name, passed, detail=""):
    icon = "PASS" if passed else "FAIL"
    print(f"[{icon}] {name}  {detail}")
    results.append((name, passed, detail))

def login():
    r = requests.post(f"{BASE}/auth/login", json={"phone": PATIENT_PHONE, "password": PATIENT_PASSWORD}, timeout=20)
    r.raise_for_status()
    data = r.json()
    return data["token"]

def auth_headers(tok):
    return {"Authorization": f"Bearer {tok}"}

def main():
    token = None
    try:
        token = login()
        record("auth/login (patient)", True, "token acquired")
    except Exception as e:
        record("auth/login (patient)", False, str(e))
        print(json.dumps(results, ensure_ascii=False))
        sys.exit(2)

    H = auth_headers(token)

    # 1) GET /labs/services
    services = []
    try:
        r = requests.get(f"{BASE}/labs/services", timeout=20)
        ok = r.status_code == 200
        services = r.json() if ok else []
        ct = len(services)
        sample = services[0] if services else {}
        required = ["id", "name_ar", "name_en", "category", "price", "turnaround_hours", "sample_type"]
        missing = [k for k in required if k not in sample]
        record(
            "GET /labs/services",
            ok and ct >= 25 and not missing,
            f"status={r.status_code} count={ct} missing_keys={missing}",
        )
    except Exception as e:
        record("GET /labs/services", False, str(e))

    # Find one CBC (or similar simple test) to use later — first non-package
    cbc_id = None
    cbc_price = 0
    for s in services:
        if not s.get("is_package") and (s.get("short_code") == "CBC" or "CBC" in (s.get("name_en") or "")):
            cbc_id = s.get("id")
            cbc_price = s.get("price", 0)
            break
    if not cbc_id:
        for s in services:
            if not s.get("is_package"):
                cbc_id = s.get("id")
                cbc_price = s.get("price", 0)
                break

    # 2) GET /labs/packages
    try:
        r = requests.get(f"{BASE}/labs/packages", timeout=20)
        ok = r.status_code == 200
        data = r.json() if ok else []
        all_pkg = all(d.get("is_package") for d in data)
        has_included = all(isinstance(d.get("included_services"), list) for d in data)
        record(
            "GET /labs/packages",
            ok and len(data) == 5 and all_pkg and has_included,
            f"status={r.status_code} count={len(data)} all_is_package={all_pkg} included_arrays={has_included}",
        )
    except Exception as e:
        record("GET /labs/packages", False, str(e))

    # 3) GET /labs/categories
    try:
        r = requests.get(f"{BASE}/labs/categories", timeout=20)
        ok = r.status_code == 200
        cats = r.json() if ok else []
        sorted_ok = all(cats[i]["count"] >= cats[i + 1]["count"] for i in range(len(cats) - 1))
        shape_ok = all("slug" in c and "count" in c for c in cats)
        record(
            "GET /labs/categories",
            ok and 6 <= len(cats) <= 10 and sorted_ok and shape_ok,
            f"status={r.status_code} count={len(cats)} sorted_desc={sorted_ok} shape_ok={shape_ok} cats={cats}",
        )
    except Exception as e:
        record("GET /labs/categories", False, str(e))

    # 4) GET /labs/services?category=hormones&search=t
    try:
        r = requests.get(f"{BASE}/labs/services", params={"category": "hormones", "search": "t"}, timeout=20)
        ok = r.status_code == 200
        data = r.json() if ok else []
        all_horm = all(d.get("category") == "hormones" for d in data)
        record(
            "GET /labs/services?category=hormones&search=t",
            ok and all_horm and len(data) <= 20,
            f"status={r.status_code} count={len(data)} all_hormones={all_horm} samples={[d.get('short_code') for d in data][:5]}",
        )
    except Exception as e:
        record("GET /labs/services?category=hormones&search=t", False, str(e))

    # 5) GET /labs/services?home_only=1
    try:
        r = requests.get(f"{BASE}/labs/services", params={"home_only": "1"}, timeout=20)
        ok = r.status_code == 200
        data = r.json() if ok else []
        all_home = all(d.get("home_visit_supported") for d in data)
        # Verify count is lower than full list (imaging is excluded)
        full_r = requests.get(f"{BASE}/labs/services", timeout=20).json()
        record(
            "GET /labs/services?home_only=1",
            ok and all_home and len(data) <= len(full_r),
            f"status={r.status_code} home_only_count={len(data)} all_count={len(full_r)} all_home_flag={all_home}",
        )
    except Exception as e:
        record("GET /labs/services?home_only=1", False, str(e))

    # 6) GET /labs/services/:id
    if cbc_id:
        try:
            r = requests.get(f"{BASE}/labs/services/{cbc_id}", timeout=20)
            ok = r.status_code == 200
            d = r.json() if ok else {}
            required = ["id", "name_ar", "category", "price", "turnaround_hours"]
            missing = [k for k in required if k not in d]
            record(
                "GET /labs/services/:id",
                ok and d.get("id") == cbc_id and not missing,
                f"status={r.status_code} id_match={d.get('id') == cbc_id} missing={missing}",
            )
        except Exception as e:
            record("GET /labs/services/:id", False, str(e))
    else:
        record("GET /labs/services/:id", False, "no non-package service available to test")

    # Negative case: non-existent id should 404
    try:
        r = requests.get(f"{BASE}/labs/services/non-existent-id-xyz", timeout=20)
        record("GET /labs/services/<bogus> 404", r.status_code == 404, f"status={r.status_code}")
    except Exception as e:
        record("GET /labs/services/<bogus> 404", False, str(e))

    # 7) POST /labs/bookings
    booking_id = None
    scheduled = (datetime.now(timezone.utc) + timedelta(days=14)).replace(hour=9, minute=0, second=0, microsecond=0)
    body = {
        "items": [{"service_id": cbc_id}],
        "scheduled_at": scheduled.isoformat().replace("+00:00", "Z"),
        "location_type": "home",
        "address": {
            "address": "الرياض حي الورود",
            "city": "الرياض",
            "district": "الورود",
            "lat": 24.7136,
            "lng": 46.6753,
        },
        "contact": {"name": "تجربة", "phone": PATIENT_PHONE},
        "payment_method": "cash",
    }
    if cbc_id:
        try:
            r = requests.post(f"{BASE}/labs/bookings", json=body, headers=H, timeout=30)
            ok = r.status_code in (200, 201)
            d = r.json() if ok else {}
            booking_id = d.get("id")
            state_ok = d.get("state") == "CREATED"
            expected_total = cbc_price + 25
            total_ok = d.get("total") == expected_total
            sh = d.get("state_history") or []
            sh_ok = len(sh) >= 1 and sh[0].get("to") == "CREATED"
            record(
                "POST /labs/bookings (home, cash)",
                ok and state_ok and total_ok and sh_ok and booking_id,
                f"status={r.status_code} state={d.get('state')} total={d.get('total')}/expected={expected_total} state_history_len={len(sh)} id={booking_id} resp={json.dumps(d, ensure_ascii=False)[:300] if not ok else ''}",
            )
        except Exception as e:
            record("POST /labs/bookings (home, cash)", False, str(e))

        # Negative tests: missing scheduled_at; missing items
        try:
            bad = dict(body); bad.pop("scheduled_at")
            r = requests.post(f"{BASE}/labs/bookings", json=bad, headers=H, timeout=20)
            record("POST /labs/bookings missing scheduled_at → 400", r.status_code == 400, f"status={r.status_code}")
        except Exception as e:
            record("POST /labs/bookings missing scheduled_at → 400", False, str(e))

        try:
            bad = dict(body); bad["items"] = []
            r = requests.post(f"{BASE}/labs/bookings", json=bad, headers=H, timeout=20)
            record("POST /labs/bookings empty items → 400", r.status_code == 400, f"status={r.status_code}")
        except Exception as e:
            record("POST /labs/bookings empty items → 400", False, str(e))

        # Unauth check
        try:
            r = requests.post(f"{BASE}/labs/bookings", json=body, timeout=20)
            record("POST /labs/bookings unauth → 401", r.status_code == 401, f"status={r.status_code}")
        except Exception as e:
            record("POST /labs/bookings unauth → 401", False, str(e))

    # 8) GET /labs/bookings/mine
    try:
        r = requests.get(f"{BASE}/labs/bookings/mine", headers=H, timeout=20)
        ok = r.status_code == 200
        data = r.json() if ok else []
        has_new = any(b.get("id") == booking_id for b in data) if booking_id else False
        record(
            "GET /labs/bookings/mine includes new booking",
            ok and has_new,
            f"status={r.status_code} count={len(data)} contains_new={has_new}",
        )
    except Exception as e:
        record("GET /labs/bookings/mine includes new booking", False, str(e))

    # 9) POST /labs/bookings/:id/cancel
    if booking_id:
        try:
            r = requests.post(f"{BASE}/labs/bookings/{booking_id}/cancel", headers=H, timeout=20)
            ok = r.status_code in (200, 201)
            d = r.json() if ok else {}
            sh = d.get("state_history") or []
            cancelled = d.get("state") == "CANCELLED"
            sh_has_cancel = any(h.get("to") == "CANCELLED" for h in sh)
            record(
                "POST /labs/bookings/:id/cancel",
                ok and cancelled and sh_has_cancel and len(sh) >= 2,
                f"status={r.status_code} state={d.get('state')} state_history_len={len(sh)} has_cancel_entry={sh_has_cancel}",
            )
        except Exception as e:
            record("POST /labs/bookings/:id/cancel", False, str(e))
    else:
        record("POST /labs/bookings/:id/cancel", False, "no booking_id (POST failed earlier)")

    # ===== PHARMACY/Orders Regression =====
    # 10) GET /medicines >= 91
    try:
        r = requests.get(f"{BASE}/medicines", timeout=20)
        ok = r.status_code == 200
        data = r.json() if ok else []
        # could be array or {items}
        items = data if isinstance(data, list) else data.get("items", [])
        record("GET /medicines (>=91)", ok and len(items) >= 91, f"status={r.status_code} count={len(items)}")
        med_id = items[0].get("id") if items else None
        med_price = items[0].get("price", 12) if items else 12
        med_name = items[0].get("name_ar", "") if items else ""
    except Exception as e:
        record("GET /medicines (>=91)", False, str(e))
        med_id = None
        med_price = 12
        med_name = ""

    # 11) POST /orders/create
    if med_id:
        try:
            order_body = {
                "items": [{"medicine_id": med_id, "qty": 1, "name_ar": med_name, "price": med_price}],
                "delivery_address": {"address": "الرياض حي الورود", "city": "الرياض", "district": "الورود", "lat": 24.7136, "lng": 46.6753},
                "contact": {"name": "تجربة", "phone": PATIENT_PHONE},
                "payment_method": "cash",
            }
            r = requests.post(f"{BASE}/orders/create", json=order_body, headers=H, timeout=30)
            ok = r.status_code in (200, 201)
            d = r.json() if ok else {}
            record(
                "POST /orders/create regression",
                ok and ("id" in d or "_id" in d),
                f"status={r.status_code} state={d.get('state')} id={d.get('id')} resp={str(d)[:200] if not ok else ''}",
            )
        except Exception as e:
            record("POST /orders/create regression", False, str(e))

    # 12) GET /prescriptions/mine
    try:
        r = requests.get(f"{BASE}/prescriptions/mine", headers=H, timeout=20)
        ok = r.status_code == 200
        data = r.json() if ok else None
        record(
            "GET /prescriptions/mine",
            ok and isinstance(data, list),
            f"status={r.status_code} count={len(data) if isinstance(data, list) else 'N/A'}",
        )
    except Exception as e:
        record("GET /prescriptions/mine", False, str(e))

    # 13) GET /auth/me
    try:
        r = requests.get(f"{BASE}/auth/me", headers=H, timeout=20)
        ok = r.status_code == 200
        d = r.json() if ok else {}
        record("GET /auth/me", ok and (d.get("phone") == PATIENT_PHONE or d.get("user", {}).get("phone") == PATIENT_PHONE), f"status={r.status_code} resp_keys={list(d.keys())[:8]}")
    except Exception as e:
        record("GET /auth/me", False, str(e))

    # 14) GET /care/doctors
    try:
        r = requests.get(f"{BASE}/care/doctors", timeout=20)
        ok = r.status_code == 200
        data = r.json() if ok else None
        if isinstance(data, dict):
            items = data.get("items", [])
            envelope = True
        else:
            items = data or []
            envelope = False
        record(
            "GET /care/doctors (paginated envelope)",
            ok and len(items) >= 5,
            f"status={r.status_code} envelope={envelope} count={len(items)} total={data.get('total') if isinstance(data, dict) else 'N/A'}",
        )
    except Exception as e:
        record("GET /care/doctors (paginated envelope)", False, str(e))

    # 15) GET /i18n?lang=ar
    try:
        r = requests.get(f"{BASE}/i18n", params={"lang": "ar"}, timeout=20)
        ok = r.status_code == 200
        data = r.json() if ok else {}
        # could be dict of keys or {items, count}
        n = len(data) if isinstance(data, dict) else 0
        record("GET /i18n?lang=ar", ok and n >= 100, f"status={r.status_code} key_count={n}")
    except Exception as e:
        record("GET /i18n?lang=ar", False, str(e))

    # Summary
    print("\n========== SUMMARY ==========")
    passed = sum(1 for _, p, _ in results if p)
    total = len(results)
    print(f"{passed}/{total} passed")
    for name, p, det in results:
        print(("✅" if p else "❌"), name, "—", det[:200])

    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
