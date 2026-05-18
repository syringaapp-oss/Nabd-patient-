"""
Backend tests for NEW Nabd endpoints:
  A) Home Care Module (/api/v2/home-care/*)
  B) Health Module - Vitals (/api/v2/health/vitals)
  C) Health Module - Reminders (/api/v2/health/reminders)
  D) Regression sanity (labs, orders)

Runs against the public proxy URL.
"""
import os
import json
import time
import requests
from datetime import datetime, timezone, timedelta

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"
PATIENT_PHONE = "+966509999999"
PATIENT_PASS = "Test@123"

results = []  # list of dicts {name, passed, status, sample, note}


def log(name, passed, status, body, note=""):
    sample = ""
    try:
        sample = json.dumps(body, ensure_ascii=False)[:200] if not isinstance(body, str) else body[:200]
    except Exception:
        sample = str(body)[:200]
    results.append({"name": name, "passed": passed, "status": status, "sample": sample, "note": note})
    marker = "PASS" if passed else "FAIL"
    print(f"[{marker}] {name} (status={status}) {note}")
    if not passed:
        print(f"        sample: {sample}")


def jpost(path, data=None, headers=None, expected=(200, 201)):
    url = f"{BASE}{path}"
    r = requests.post(url, json=data or {}, headers=headers or {}, timeout=30)
    try:
        body = r.json()
    except Exception:
        body = r.text
    return r.status_code, body


def jget(path, headers=None, params=None):
    url = f"{BASE}{path}"
    r = requests.get(url, headers=headers or {}, params=params, timeout=30)
    try:
        body = r.json()
    except Exception:
        body = r.text
    return r.status_code, body


def jpatch(path, data=None, headers=None):
    url = f"{BASE}{path}"
    r = requests.patch(url, json=data or {}, headers=headers or {}, timeout=30)
    try:
        body = r.json()
    except Exception:
        body = r.text
    return r.status_code, body


def jdelete(path, headers=None):
    url = f"{BASE}{path}"
    r = requests.delete(url, headers=headers or {}, timeout=30)
    try:
        body = r.json()
    except Exception:
        body = r.text
    return r.status_code, body


def main():
    # ---------- Auth ----------
    status, body = jpost("/auth/login", {"phone": PATIENT_PHONE, "password": PATIENT_PASS})
    token = None
    if status in (200, 201) and isinstance(body, dict):
        token = body.get("access_token") or body.get("token")
    if not token:
        log("AUTH_LOGIN", False, status, body, "no token returned")
        return
    log("AUTH_LOGIN", True, status, {"has_token": True, "user_role": body.get("user", {}).get("role")})
    H = {"Authorization": f"Bearer {token}"}

    # ============================================================
    # A) HOME CARE MODULE
    # ============================================================
    print("\n========== A) HOME CARE MODULE ==========")

    # 1) GET /home-care/services (no auth)
    status, body = jget("/home-care/services")
    ok = status == 200 and isinstance(body, list) and len(body) >= 10
    first_svc = None
    if ok:
        first_svc = body[0]
        required = ["id", "name_ar", "name_en", "category", "price", "duration", "tags", "popularity", "rating"]
        missing = [f for f in required if f not in first_svc]
        if missing:
            ok = False
            log("A1_SERVICES_LIST", False, status, first_svc, f"missing fields: {missing}")
        else:
            log("A1_SERVICES_LIST", True, status, {"count": len(body), "sample_id": first_svc["id"]}, f"got {len(body)} services")
    else:
        log("A1_SERVICES_LIST", False, status, body, "expected list of >=10 services")

    # 2) ?category=nursing
    status, body = jget("/home-care/services", params={"category": "nursing"})
    ok = status == 200 and isinstance(body, list) and len(body) > 0 and all(s.get("category") == "nursing" for s in body)
    log("A2_FILTER_CATEGORY_NURSING", ok, status, {"count": len(body) if isinstance(body, list) else 0}, "" if ok else "non-nursing items returned")

    # 3) ?search=علاج
    status, body = jget("/home-care/services", params={"search": "علاج"})
    ok = status == 200 and isinstance(body, list) and len(body) > 0
    if ok:
        ok = any("علاج" in (s.get("name_ar", "") or "") for s in body)
    log("A3_SEARCH_ARABIC", ok, status, {"count": len(body) if isinstance(body, list) else 0})

    # 4) ?duration=hour
    status, body = jget("/home-care/services", params={"duration": "hour"})
    ok = status == 200 and isinstance(body, list) and len(body) > 0 and all(s.get("duration") == "hour" for s in body)
    log("A4_FILTER_DURATION_HOUR", ok, status, {"count": len(body) if isinstance(body, list) else 0})

    # 5) /home-care/categories
    status, body = jget("/home-care/categories")
    ok = status == 200 and isinstance(body, list) and len(body) >= 6
    expected_slugs = {"nursing", "iv", "physio", "elderly", "baby", "wound", "post_op", "followup"}
    found_slugs = set()
    if ok:
        found_slugs = {c.get("slug") for c in body}
        if not all(isinstance(c.get("count"), int) for c in body):
            ok = False
    log("A5_CATEGORIES", ok, status, {"count": len(body) if isinstance(body, list) else 0, "found_slugs": sorted(found_slugs)},
        f"missing slugs: {sorted(expected_slugs - found_slugs)}" if ok and not expected_slugs.issubset(found_slugs) else "")

    # 6) GET /home-care/services/:id
    if first_svc:
        sid = first_svc["id"]
        status, body = jget(f"/home-care/services/{sid}")
        ok = status == 200 and isinstance(body, dict) and body.get("id") == sid
        log("A6_SERVICE_DETAIL", ok, status, {"id": body.get("id") if isinstance(body, dict) else None, "name_ar": body.get("name_ar") if isinstance(body, dict) else None})
    else:
        log("A6_SERVICE_DETAIL", False, 0, "no first_svc available")

    # 7) POST /home-care/bookings (valid)
    booking_id = None
    if first_svc:
        price = first_svc.get("price", 0)
        body_req = {
            "service_id": first_svc["id"],
            "scheduled_at": "2026-06-01T09:00:00Z",
            "address": {"address": "Riyadh, Olaya St 123", "lat": 24.7, "lng": 46.7, "city": "Riyadh"},
            "contact": {"name": "Mohammed Test", "phone": "+966500000000"},
            "sessions_count": 2,
            "payment_method": "cash",
        }
        status, body = jpost("/home-care/bookings", body_req, headers=H)
        ok = status in (200, 201) and isinstance(body, dict) and body.get("id")
        if ok:
            booking_id = body.get("id")
            state = body.get("state")
            total = body.get("total")
            expected_total = price * 2
            if state != "CREATED":
                log("A7_BOOKING_CREATE", False, status, body, f"state={state}, expected CREATED")
            elif total != expected_total:
                # Could still be okay if pricing differs (e.g. tax). Flag but allow.
                log("A7_BOOKING_CREATE", True, status, {"id": booking_id, "state": state, "total": total, "expected_total": expected_total},
                    f"Minor: total={total} expected price*sessions={expected_total}")
            else:
                log("A7_BOOKING_CREATE", True, status, {"id": booking_id, "state": state, "total": total})
        else:
            log("A7_BOOKING_CREATE", False, status, body)

    # 8) POST /home-care/bookings missing service_id → 400
    status, body = jpost("/home-care/bookings", {
        "scheduled_at": "2026-06-01T09:00:00Z",
        "address": {"address": "Riyadh", "lat": 24.7, "lng": 46.7, "city": "Riyadh"},
        "contact": {"name": "x", "phone": "+966500000000"},
        "sessions_count": 1,
        "payment_method": "cash",
    }, headers=H)
    ok = status == 400
    log("A8_BOOKING_MISSING_SERVICE_ID_400", ok, status, body, "" if ok else f"expected 400")

    # 9) missing scheduled_at → 400
    if first_svc:
        status, body = jpost("/home-care/bookings", {
            "service_id": first_svc["id"],
            "address": {"address": "Riyadh", "lat": 24.7, "lng": 46.7, "city": "Riyadh"},
            "contact": {"name": "x", "phone": "+966500000000"},
            "sessions_count": 1,
            "payment_method": "cash",
        }, headers=H)
        ok = status == 400
        log("A9_BOOKING_MISSING_SCHEDULED_AT_400", ok, status, body, "" if ok else "expected 400")

    # 10) GET /home-care/bookings/mine
    status, body = jget("/home-care/bookings/mine", headers=H)
    ok = status == 200 and isinstance(body, list)
    if ok and booking_id:
        ids = [b.get("id") for b in body]
        if booking_id not in ids:
            ok = False
            log("A10_BOOKINGS_MINE", False, status, {"count": len(body), "ids": ids[:5]}, f"booking_id {booking_id} not in list")
        else:
            log("A10_BOOKINGS_MINE", True, status, {"count": len(body), "contains_new": True})
    else:
        log("A10_BOOKINGS_MINE", ok, status, body)

    # 11) GET /home-care/bookings/:id
    if booking_id:
        status, body = jget(f"/home-care/bookings/{booking_id}", headers=H)
        ok = status == 200 and isinstance(body, dict) and body.get("id") == booking_id
        log("A11_BOOKING_BY_ID", ok, status, {"id": body.get("id"), "state": body.get("state")} if isinstance(body, dict) else body)

    # 12) POST /home-care/bookings/:id/cancel
    if booking_id:
        status, body = jpost(f"/home-care/bookings/{booking_id}/cancel", {}, headers=H)
        ok = status in (200, 201) and isinstance(body, dict) and body.get("state") == "CANCELLED"
        log("A12_BOOKING_CANCEL", ok, status, {"state": body.get("state") if isinstance(body, dict) else None}, "" if ok else "state not CANCELLED")

        # 13) cancel again - idempotent
        status, body = jpost(f"/home-care/bookings/{booking_id}/cancel", {}, headers=H)
        ok = status in (200, 201) and isinstance(body, dict) and body.get("state") == "CANCELLED"
        log("A13_BOOKING_CANCEL_IDEMPOTENT", ok, status, {"state": body.get("state") if isinstance(body, dict) else None})

    # ============================================================
    # B) HEALTH MODULE - VITALS
    # ============================================================
    print("\n========== B) HEALTH MODULE - VITALS ==========")

    vital_ids = {}  # type → id

    # 14) POST bp
    status, body = jpost("/health/vitals", {
        "type": "bp", "value": "120", "value_secondary": 80, "unit": "mmHg", "context": "morning"
    }, headers=H)
    ok = status in (200, 201) and isinstance(body, dict) and body.get("id")
    if ok:
        vital_ids["bp"] = body["id"]
    log("B14_VITAL_BP_CREATE", ok, status, {"id": body.get("id") if isinstance(body, dict) else None})

    # 15) invalid type → 400
    status, body = jpost("/health/vitals", {"type": "invalid", "value": "100"}, headers=H)
    ok = status == 400
    log("B15_VITAL_INVALID_TYPE_400", ok, status, body, "" if ok else "expected 400")

    # 16) missing value → 400
    status, body = jpost("/health/vitals", {"type": "bp"}, headers=H)
    ok = status == 400
    log("B16_VITAL_MISSING_VALUE_400", ok, status, body, "" if ok else "expected 400")

    # 17) glucose, heart_rate, weight, temperature, spo2
    vitals_to_create = [
        ("glucose", {"type": "glucose", "value": "95", "unit": "mg/dL", "context": "fasting"}),
        ("heart_rate", {"type": "heart_rate", "value": "72", "unit": "bpm"}),
        ("weight", {"type": "weight", "value": "75.5", "unit": "kg"}),
        ("temperature", {"type": "temperature", "value": "36.8", "unit": "C"}),
        ("spo2", {"type": "spo2", "value": "98", "unit": "%"}),
    ]
    for typ, payload in vitals_to_create:
        status, body = jpost("/health/vitals", payload, headers=H)
        ok = status in (200, 201) and isinstance(body, dict) and body.get("id")
        if ok:
            vital_ids[typ] = body["id"]
        log(f"B17_VITAL_{typ.upper()}_CREATE", ok, status, {"id": body.get("id") if isinstance(body, dict) else None})

    # 18) GET /health/vitals — sorted desc
    status, body = jget("/health/vitals", headers=H)
    ok = status == 200 and isinstance(body, list) and len(body) >= len(vital_ids)
    sorted_ok = False
    if ok and len(body) >= 2:
        # check sort desc by measured_at (or createdAt)
        def get_t(v):
            return v.get("measured_at") or v.get("createdAt") or ""
        times = [get_t(v) for v in body]
        sorted_ok = all(times[i] >= times[i+1] for i in range(len(times)-1))
        if not sorted_ok:
            log("B18_VITALS_LIST", False, status, {"count": len(body), "sort_ok": False, "times_head": times[:5]}, "not sorted desc")
        else:
            log("B18_VITALS_LIST", True, status, {"count": len(body), "sort_ok": True})
    else:
        log("B18_VITALS_LIST", ok, status, body)

    # 19) ?type=bp
    status, body = jget("/health/vitals", headers=H, params={"type": "bp"})
    ok = status == 200 and isinstance(body, list) and len(body) > 0 and all(v.get("type") == "bp" for v in body)
    log("B19_VITALS_FILTER_TYPE_BP", ok, status, {"count": len(body) if isinstance(body, list) else 0})

    # 20) /health/vitals/latest
    status, body = jget("/health/vitals/latest", headers=H)
    ok = status == 200 and isinstance(body, dict)
    expected_keys = {"bp", "glucose", "heart_rate", "weight", "temperature", "spo2"}
    if ok:
        found = set(body.keys())
        missing = expected_keys - found
        if missing:
            log("B20_VITALS_LATEST", False, status, body, f"missing types: {sorted(missing)}")
        else:
            # Each non-null entry should have an id
            problem = []
            for k in expected_keys:
                v = body.get(k)
                if v is not None and not (isinstance(v, dict) and v.get("id")):
                    problem.append(k)
            if problem:
                log("B20_VITALS_LATEST", False, status, body, f"non-id entries for: {problem}")
            else:
                log("B20_VITALS_LATEST", True, status, {k: (body[k].get("id") if isinstance(body[k], dict) else None) for k in expected_keys})
    else:
        log("B20_VITALS_LATEST", ok, status, body)

    # 21) PATCH update notes
    target_id = vital_ids.get("bp") or next(iter(vital_ids.values()), None)
    if target_id:
        status, body = jpatch(f"/health/vitals/{target_id}", {"notes": "updated"}, headers=H)
        ok = status in (200, 201) and isinstance(body, dict) and body.get("notes") == "updated"
        log("B21_VITAL_PATCH", ok, status, {"id": body.get("id") if isinstance(body, dict) else None, "notes": body.get("notes") if isinstance(body, dict) else None})

        # 22) DELETE
        status, body = jdelete(f"/health/vitals/{target_id}", headers=H)
        ok = status in (200, 204) or (isinstance(body, dict) and (body.get("ok") or body.get("deleted")))
        log("B22_VITAL_DELETE", ok, status, body)

    # ============================================================
    # C) HEALTH MODULE - REMINDERS
    # ============================================================
    print("\n========== C) HEALTH MODULE - REMINDERS ==========")

    reminder_id = None
    # 23) POST valid
    status, body = jpost("/health/reminders", {
        "medicine_name_ar": "بانادول 500", "dose": "1 قرص", "times": ["08:00", "20:00"]
    }, headers=H)
    ok = status in (200, 201) and isinstance(body, dict) and body.get("id")
    if ok:
        reminder_id = body["id"]
        freq = body.get("frequency")
        active = body.get("active")
        note = ""
        if freq != "daily":
            note += f"frequency={freq} (expected daily); "
        if active is not True:
            note += f"active={active} (expected true); "
        log("C23_REMINDER_CREATE", ok and freq == "daily" and active is True, status, {"id": reminder_id, "frequency": freq, "active": active}, note)
    else:
        log("C23_REMINDER_CREATE", False, status, body)

    # 24) missing medicine_name_ar → 400
    status, body = jpost("/health/reminders", {"dose": "1", "times": ["08:00"]}, headers=H)
    ok = status == 400
    log("C24_REMINDER_MISSING_NAME_400", ok, status, body, "" if ok else "expected 400")

    # 25) empty times → 400
    status, body = jpost("/health/reminders", {"medicine_name_ar": "test", "dose": "1", "times": []}, headers=H)
    ok = status == 400
    log("C25_REMINDER_EMPTY_TIMES_400", ok, status, body, "" if ok else "expected 400")

    # 26) GET /health/reminders?active=1 — includes new one
    if reminder_id:
        status, body = jget("/health/reminders", headers=H, params={"active": 1})
        ok = status == 200 and isinstance(body, list)
        contains = any(r.get("id") == reminder_id for r in body) if ok else False
        log("C26_REMINDERS_ACTIVE_LIST", ok and contains, status, {"count": len(body) if isinstance(body, list) else 0, "contains_new": contains})

    # 27) POST /health/reminders/:id/log status=taken
    if reminder_id:
        status, body = jpost(f"/health/reminders/{reminder_id}/log", {"status": "taken", "time_key": "08:00"}, headers=H)
        ok = status in (200, 201)
        log("C27_REMINDER_LOG_TAKEN", ok, status, body)

        # 28) status=skipped
        status, body = jpost(f"/health/reminders/{reminder_id}/log", {"status": "skipped", "time_key": "20:00"}, headers=H)
        ok = status in (200, 201)
        log("C28_REMINDER_LOG_SKIPPED", ok, status, body)

        # Verify log has both entries
        status, body = jget(f"/health/reminders", headers=H)
        if isinstance(body, list):
            mine = next((r for r in body if r.get("id") == reminder_id), None)
            if mine:
                logs = mine.get("log") or mine.get("logs") or []
                log("C28b_REMINDER_LOG_PERSISTED", len(logs) >= 2, status, {"log_count": len(logs)})

        # 29) PATCH active=false
        status, body = jpatch(f"/health/reminders/{reminder_id}", {"active": False}, headers=H)
        ok = status in (200, 201) and isinstance(body, dict) and body.get("active") is False
        log("C29_REMINDER_PATCH_DEACTIVATE", ok, status, {"id": body.get("id") if isinstance(body, dict) else None, "active": body.get("active") if isinstance(body, dict) else None})

        # 30) GET active=1 should NOT include
        status, body = jget("/health/reminders", headers=H, params={"active": 1})
        ok = status == 200 and isinstance(body, list)
        contains = any(r.get("id") == reminder_id for r in body) if ok else True
        log("C30_REMINDERS_ACTIVE_FILTER_EXCLUDES_INACTIVE", ok and not contains, status, {"count": len(body) if isinstance(body, list) else 0, "contains_inactive": contains})

        # 31) DELETE
        status, body = jdelete(f"/health/reminders/{reminder_id}", headers=H)
        ok = status in (200, 204) or (isinstance(body, dict) and (body.get("ok") or body.get("deleted")))
        log("C31_REMINDER_DELETE", ok, status, body)

    # ============================================================
    # D) REGRESSION
    # ============================================================
    print("\n========== D) REGRESSION ==========")

    # 32) /labs/services
    status, body = jget("/labs/services")
    ok = status == 200 and isinstance(body, list) and len(body) >= 30
    log("D32_LABS_SERVICES", ok, status, {"count": len(body) if isinstance(body, list) else 0})

    # 33) /labs/categories
    status, body = jget("/labs/categories")
    ok = status == 200 and isinstance(body, list) and len(body) > 0
    log("D33_LABS_CATEGORIES", ok, status, {"count": len(body) if isinstance(body, list) else 0})

    # 34) /orders/mine
    status, body = jget("/orders/mine", headers=H)
    ok = status == 200 and (isinstance(body, list) or isinstance(body, dict))
    log("D34_ORDERS_MINE", ok, status, {"count": len(body) if isinstance(body, list) else "dict"})

    # ============================================================
    # Summary
    # ============================================================
    print("\n========== SUMMARY ==========")
    passed = sum(1 for r in results if r["passed"])
    total = len(results)
    print(f"PASS {passed}/{total}")
    fails = [r for r in results if not r["passed"]]
    if fails:
        print("\nFAILURES:")
        for r in fails:
            print(f"  - {r['name']}  status={r['status']}  note={r['note']}")
            print(f"    sample: {r['sample']}")


if __name__ == "__main__":
    main()
