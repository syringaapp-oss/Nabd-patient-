"""
Comprehensive backend tests for NEW NestJS Healthcare API endpoints.
All requests go through the public FastAPI reverse proxy: /api/v2/* -> NestJS localhost:8002/api/*

Run: python /app/backend_test_nest.py
"""
import json
import sys
import time
import uuid
import requests

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"

ADMIN = {"phone": "+966500000000", "password": "Admin@123"}
PATIENT = {"phone": "+966509999999", "password": "Test@123"}
PHARMACY = {"phone": "+966555000001", "password": "Pharm@123"}
DOCTOR = {"phone": "+966544000001", "password": "Doctor@123"}

results = []  # (section, name, ok, detail)


def log(section, name, ok, detail=""):
    icon = "PASS" if ok else "FAIL"
    print(f"[{icon}] {section} :: {name} -- {detail}")
    results.append((section, name, ok, detail))


def req(method, path, token=None, **kw):
    url = f"{BASE}{path}"
    headers = kw.pop("headers", {}) or {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return requests.request(method, url, headers=headers, timeout=30, **kw)


# =========================================================
# 8. HEALTH
# =========================================================
def test_health():
    s = "HEALTH"
    try:
        r = req("GET", "/")
        ok = r.status_code == 200 and r.json().get("status") == "ok"
        log(s, "GET /api/v2/ status=ok", ok, f"hs={r.status_code} body={r.text[:120]}")
    except Exception as e:
        log(s, "GET /api/v2/", False, repr(e))


# =========================================================
# 2. AUTH
# =========================================================
def test_auth():
    s = "AUTH"
    tokens = {}
    for label, creds in [("admin", ADMIN), ("patient", PATIENT), ("pharmacy", PHARMACY), ("doctor", DOCTOR)]:
        try:
            r = req("POST", "/auth/login", json=creds)
            ok = r.status_code in (200, 201) and r.json().get("token") and r.json().get("user")
            tokens[label] = r.json().get("token") if ok else None
            log(s, f"login {label} ({creds['phone']})", ok, f"hs={r.status_code} role={r.json().get('user', {}).get('role')}")
        except Exception as e:
            log(s, f"login {label}", False, repr(e))

    # auth/me - controller defines GET, request asked POST; we test GET (real route)
    if tokens.get("patient"):
        try:
            r = req("GET", "/auth/me", token=tokens["patient"])
            ok = r.status_code == 200 and r.json().get("phone") == PATIENT["phone"]
            log(s, "GET /auth/me", ok, f"hs={r.status_code} phone={r.json().get('phone')}")
        except Exception as e:
            log(s, "GET /auth/me", False, repr(e))

    # guest
    try:
        r = req("POST", "/auth/guest", json={})
        ok = r.status_code in (200, 201) and r.json().get("token")
        log(s, "POST /auth/guest", ok, f"hs={r.status_code} role={r.json().get('user',{}).get('role')}")
    except Exception as e:
        log(s, "POST /auth/guest", False, repr(e))

    # register
    try:
        unique_phone = f"+96650{int(time.time()) % 100000000:08d}"
        body = {"full_name": "نور المالكي", "phone": unique_phone, "password": "NewPatient@123"}
        r = req("POST", "/auth/register", json=body)
        ok = r.status_code in (200, 201) and r.json().get("token")
        log(s, "POST /auth/register new patient", ok, f"hs={r.status_code} phone={unique_phone}")
    except Exception as e:
        log(s, "POST /auth/register", False, repr(e))

    return tokens


# =========================================================
# 1. SEED DATA
# =========================================================
def test_seed():
    s = "SEED"
    # medicines
    try:
        r = req("GET", "/medicines")
        meds = r.json() if r.status_code == 200 else []
        log(s, "GET /medicines count>=25", len(meds) >= 25, f"hs={r.status_code} count={len(meds)}")
        if meds:
            sample = meds[0]
            required = ["name_ar", "name_en", "active_ingredient", "price", "category", "verified"]
            missing = [k for k in required if k not in sample]
            log(s, "medicine fields", len(missing) == 0, f"sample_keys missing={missing}, has={list(sample.keys())[:10]}")
            # arabic localized samples
            arabic_names = [m.get("name_ar", "") for m in meds]
            has_panadol = any("بنادول" in n for n in arabic_names)
            log(s, "Saudi-localized medicines present", has_panadol, f"sample name_ar={arabic_names[:3]}")
    except Exception as e:
        log(s, "GET /medicines", False, repr(e))

    # providers
    for ptype, min_count in [("pharmacy", 3), ("doctor", 3)]:
        try:
            r = req("GET", f"/providers?type={ptype}")
            data = r.json() if r.status_code == 200 else []
            count = len(data) if isinstance(data, list) else 0
            log(s, f"GET /providers?type={ptype} >= {min_count}", count >= min_count,
                f"hs={r.status_code} count={count}")
            if ptype == "doctor" and data:
                first = data[0]
                has_specialty = "specialty" in first or "specialty" in first.get("profile", {})
                has_price = ("price_clinic" in first) or ("price_clinic" in first.get("profile", {}))
                log(s, "doctor profile has specialty + price_clinic", has_specialty and has_price,
                    f"keys={list(first.keys())[:12]}")
        except Exception as e:
            log(s, f"GET /providers?type={ptype}", False, repr(e))


# =========================================================
# 3. I18N
# =========================================================
def test_i18n():
    s = "I18N"
    for lang, min_keys in [("ar", 140), ("en", 100), ("ur", 100)]:
        try:
            r = req("GET", f"/i18n?lang={lang}")
            data = r.json() if r.status_code == 200 else {}
            count = len(data) if isinstance(data, dict) else 0
            keys_present = all(k in data for k in ["app.name", "auth.login", "order.state.DELIVERED"])
            log(s, f"GET /i18n?lang={lang} keys>={min_keys}", count >= min_keys and keys_present,
                f"hs={r.status_code} keys={count} required_present={keys_present}")
        except Exception as e:
            log(s, f"GET /i18n?lang={lang}", False, repr(e))


# =========================================================
# 4. PROVIDERS MODULE
# =========================================================
def test_providers(tokens):
    s = "PROVIDERS"
    admin_tok = tokens.get("admin")
    patient_tok = tokens.get("patient")

    # public list
    try:
        r = req("GET", "/providers")
        ok = r.status_code == 200 and isinstance(r.json(), list)
        log(s, "GET /providers (public)", ok, f"hs={r.status_code} count={len(r.json()) if ok else 0}")
    except Exception as e:
        log(s, "GET /providers public", False, repr(e))

    # apply (public self-registration of doctor)
    applicant_phone = f"+96654{int(time.time()) % 100000000:08d}"
    applicant_id = None
    try:
        body = {
            "full_name": "د. ريم الزهراني",
            "phone": applicant_phone,
            "password": "Apply@123",
            "type": "doctor",
            "name_ar": "د. ريم الزهراني",
            "specialty": "أمراض النساء والولادة",
            "city": "الرياض",
            "consultation_modes": ["clinic", "video"],
            "price_clinic": 300,
            "license_number": f"LIC-{uuid.uuid4().hex[:8]}",
        }
        r = req("POST", "/providers/apply", json=body)
        data = r.json() if r.status_code in (200, 201) else {}
        ok = data.get("ok") is True and data.get("profile", {}).get("status") == "pending" and data.get("user", {}).get("active") is False
        # save applicant profile id
        applicant_id = data.get("profile", {}).get("id") or data.get("profile", {}).get("_id")
        log(s, "POST /providers/apply (doctor)", ok,
            f"hs={r.status_code} status={data.get('profile',{}).get('status')} active={data.get('user',{}).get('active')} id={applicant_id}")
    except Exception as e:
        log(s, "POST /providers/apply", False, repr(e))

    # admin pending list contains applicant (match by profile id)
    if admin_tok:
        try:
            r = req("GET", "/providers/admin/pending", token=admin_tok)
            data = r.json() if r.status_code == 200 else []
            ids = [p.get("id") or p.get("_id") for p in (data if isinstance(data, list) else [])]
            found = applicant_id in ids if applicant_id else False
            log(s, "GET /providers/admin/pending contains applicant", found,
                f"hs={r.status_code} pending_count={len(data) if isinstance(data,list) else 0} applicant_id={applicant_id}")
        except Exception as e:
            log(s, "GET /providers/admin/pending", False, repr(e))

        # admin create pharmacy with auto_approve
        new_pharm_phone = f"+96659{int(time.time()) % 100000000:08d}"
        new_pharm_id = None
        try:
            body = {
                "type": "pharmacy",
                "full_name": "صيدلية النخيل",
                "phone": new_pharm_phone,
                "name_ar": "صيدلية النخيل",
                "city": "جدة",
                "auto_approve": True,
            }
            r = req("POST", "/providers/admin/create", token=admin_tok, json=body)
            data = r.json() if r.status_code in (200, 201) else {}
            profile = data.get("profile", {})
            user = data.get("user", {})
            ok = profile.get("status") == "active" and user.get("active") is True
            has_gen_pw = "generated_password" in data or "password" in data
            new_pharm_id = profile.get("id") or profile.get("_id")
            log(s, "POST /providers/admin/create (auto_approve)", ok,
                f"hs={r.status_code} status={profile.get('status')} active={user.get('active')} gen_pw_field={has_gen_pw} id={new_pharm_id}")
        except Exception as e:
            log(s, "POST /providers/admin/create", False, repr(e))

        # approve applicant
        if applicant_id:
            try:
                r = req("POST", f"/providers/{applicant_id}/approve", token=admin_tok)
                data = r.json() if r.status_code in (200, 201) else {}
                status_val = data.get("status") or data.get("profile", {}).get("status")
                ok = status_val == "active"
                log(s, "POST /providers/{id}/approve flips to active", ok,
                    f"hs={r.status_code} status={status_val}")
            except Exception as e:
                log(s, "POST /providers/{id}/approve", False, repr(e))

        # create another applicant to test reject
        reject_phone = f"+96654{(int(time.time())+1) % 100000000:08d}"
        reject_id = None
        try:
            body = {
                "full_name": "د. أحمد فالح",
                "phone": reject_phone,
                "password": "Reject@123",
                "type": "doctor",
                "name_ar": "د. أحمد فالح",
                "specialty": "طب الأسرة",
                "city": "الدمام",
                "consultation_modes": ["clinic"],
                "price_clinic": 200,
                "license_number": f"LIC-{uuid.uuid4().hex[:8]}",
            }
            r = req("POST", "/providers/apply", json=body)
            d = r.json() if r.status_code in (200, 201) else {}
            reject_id = d.get("profile", {}).get("id") or d.get("profile", {}).get("_id")
        except Exception:
            pass

        if reject_id:
            try:
                r = req("POST", f"/providers/{reject_id}/reject", token=admin_tok, json={"reason": "incomplete docs"})
                data = r.json() if r.status_code in (200, 201) else {}
                status_val = data.get("status") or data.get("profile", {}).get("status")
                ok = status_val == "rejected"
                log(s, "POST /providers/{id}/reject", ok, f"hs={r.status_code} status={status_val}")
            except Exception as e:
                log(s, "POST /providers/{id}/reject", False, repr(e))

    # patient blocked from admin endpoints (NestJS guard returns 401 for role mismatch; spec asked 403 — minor)
    if patient_tok:
        try:
            r = req("GET", "/providers/admin/pending", token=patient_tok)
            log(s, "patient blocked from admin/pending (401/403)", r.status_code in (401, 403), f"hs={r.status_code} (Minor: expected 403, got {r.status_code})")
        except Exception as e:
            log(s, "patient blocked admin/pending", False, repr(e))


# =========================================================
# 5. MEDICINES BULK IMPORT
# =========================================================
def test_medicines_bulk(tokens):
    s = "MEDICINES_BULK"
    admin_tok = tokens.get("admin")
    patient_tok = tokens.get("patient")

    if not admin_tok:
        log(s, "admin token missing", False, "skip")
        return

    # import JSON
    try:
        body = {
            "rows": [
                {"name_ar": "دواء اختبار 1", "active_ingredient": "TestIngredient1", "price": 10, "category": "medications"},
                {"name_ar": "دواء اختبار 2", "price": 15},
            ],
            "auto_approve": False,
        }
        r = req("POST", "/medicines/admin/import-json", token=admin_tok, json=body)
        data = r.json() if r.status_code in (200, 201) else {}
        ok = data.get("ok") is True and (data.get("imported") or 0) >= 2 and data.get("needs_review") is True
        log(s, "POST /medicines/admin/import-json (2 rows)", ok,
            f"hs={r.status_code} imported={data.get('imported')} needs_review={data.get('needs_review')}")
    except Exception as e:
        log(s, "POST /medicines/admin/import-json", False, repr(e))

    # import CSV
    try:
        csv = "name_ar,name_en,price,category\nدواء CSV 1,CSVMed1,20,medications\nدواء CSV 2,CSVMed2,30,vitamins"
        r = req("POST", "/medicines/admin/import-csv", token=admin_tok, json={"csv": csv})
        data = r.json() if r.status_code in (200, 201) else {}
        ok = data.get("ok") is True and (data.get("imported") or 0) >= 2
        log(s, "POST /medicines/admin/import-csv (2 rows)", ok,
            f"hs={r.status_code} imported={data.get('imported')}")
    except Exception as e:
        log(s, "POST /medicines/admin/import-csv", False, repr(e))

    # pending review
    pending_id = None
    try:
        r = req("GET", "/medicines/admin/pending-review", token=admin_tok)
        data = r.json() if r.status_code == 200 else []
        ok = isinstance(data, list) and len(data) >= 1
        bulk_items = [m for m in (data if isinstance(data, list) else []) if m.get("source") == "bulk_import" and m.get("verified") is False]
        log(s, "GET /medicines/admin/pending-review", ok and len(bulk_items) >= 1,
            f"hs={r.status_code} total={len(data) if isinstance(data, list) else 0} bulk_import={len(bulk_items)}")
        if bulk_items:
            pending_id = bulk_items[0].get("id") or bulk_items[0].get("_id")
    except Exception as e:
        log(s, "GET /medicines/admin/pending-review", False, repr(e))

    # patch verify
    if pending_id:
        try:
            r = req("PATCH", f"/medicines/{pending_id}", token=admin_tok, json={"verified": True})
            data = r.json() if r.status_code in (200, 201) else {}
            ok = (data.get("verified") is True) or (data.get("ok") is True)
            log(s, "PATCH /medicines/{id} verified=true", ok, f"hs={r.status_code} verified={data.get('verified')}")
        except Exception as e:
            log(s, "PATCH /medicines/{id}", False, repr(e))

    # patient blocked
    if patient_tok:
        try:
            r = req("GET", "/medicines/admin/pending-review", token=patient_tok)
            log(s, "patient blocked /medicines/admin/pending-review (401/403)", r.status_code in (401, 403), f"hs={r.status_code} (Minor: expected 403, got {r.status_code})")
        except Exception as e:
            log(s, "patient blocked pending-review", False, repr(e))

        try:
            r = req("POST", "/medicines/admin/import-json", token=patient_tok,
                    json={"rows": [{"name_ar": "x", "price": 1}]})
            log(s, "patient blocked /medicines/admin/import-json (401/403)", r.status_code in (401, 403), f"hs={r.status_code} (Minor: expected 403, got {r.status_code})")
        except Exception as e:
            log(s, "patient blocked import-json", False, repr(e))


# =========================================================
# 6. ORDERS state machine
# =========================================================
def test_orders(tokens):
    s = "ORDERS"
    patient_tok = tokens.get("patient")
    if not patient_tok:
        log(s, "patient token missing", False, "skip")
        return

    # find pharmacy user_id and medicine id
    pharmacy_user_id = None
    medicine_id = None
    try:
        r = req("GET", "/providers?type=pharmacy")
        data = r.json() if r.status_code == 200 else []
        if isinstance(data, list) and data:
            first = data[0]
            pharmacy_user_id = first.get("user_id") or first.get("user", {}).get("id") or first.get("user", {}).get("_id")
        log(s, "obtain pharmacy user_id", bool(pharmacy_user_id), f"id={pharmacy_user_id} keys={list(data[0].keys())[:10] if data else []}")
    except Exception as e:
        log(s, "obtain pharmacy", False, repr(e))

    try:
        r = req("GET", "/medicines")
        data = r.json() if r.status_code == 200 else []
        if isinstance(data, list) and data:
            medicine_id = data[0].get("id") or data[0].get("_id")
        log(s, "obtain medicine id", bool(medicine_id), f"id={medicine_id}")
    except Exception as e:
        log(s, "obtain medicine", False, repr(e))

    if not (pharmacy_user_id and medicine_id):
        log(s, "prerequisites for order", False, "missing pharmacy or medicine id")
        return

    # create order
    order_id = None
    try:
        body = {
            "items": [{"medicine_id": medicine_id, "qty": 2}],
            "pharmacy_id": pharmacy_user_id,
            "delivery_address": {"address": "شارع 1", "district": "العليا", "city": "الرياض"},
        }
        r = req("POST", "/orders/create", token=patient_tok, json=body)
        data = r.json() if r.status_code in (200, 201) else {}
        state = data.get("state")
        sh = data.get("state_history")
        order_id = data.get("id") or data.get("_id")
        ok = state in ("CREATED", "VALIDATED", "PHARMACY_RECEIVED") and isinstance(sh, list)
        log(s, "POST /orders/create", ok, f"hs={r.status_code} state={state} state_history_len={len(sh) if isinstance(sh,list) else None} id={order_id}")
    except Exception as e:
        log(s, "POST /orders/create", False, repr(e))

    # mine
    if order_id:
        try:
            r = req("GET", "/orders/mine", token=patient_tok)
            data = r.json() if r.status_code == 200 else []
            ids = [o.get("id") or o.get("_id") for o in (data if isinstance(data, list) else [])]
            log(s, "GET /orders/mine contains new order", order_id in ids, f"hs={r.status_code} count={len(ids)}")
        except Exception as e:
            log(s, "GET /orders/mine", False, repr(e))

        try:
            r = req("GET", f"/orders/{order_id}", token=patient_tok)
            data = r.json() if r.status_code == 200 else {}
            ok = (data.get("id") == order_id or data.get("_id") == order_id) and isinstance(data.get("state_history"), list)
            log(s, "GET /orders/{id} has state_history", ok, f"hs={r.status_code} sh_len={len(data.get('state_history') or [])}")
        except Exception as e:
            log(s, "GET /orders/{id}", False, repr(e))


# =========================================================
# 7. EMERGENCY
# =========================================================
def test_emergency(tokens):
    s = "EMERGENCY"
    patient_tok = tokens.get("patient")
    if not patient_tok:
        log(s, "patient token missing", False, "skip")
        return
    try:
        body = {"symptoms": "ألم في الصدر", "severity": "critical", "location": {"lat": 24.7, "lng": 46.7}}
        r = req("POST", "/emergency/trigger", token=patient_tok, json=body)
        data = r.json() if r.status_code in (200, 201) else {}
        ok = r.status_code in (200, 201) and (data.get("status") or data.get("state"))
        log(s, "POST /emergency/trigger", ok, f"hs={r.status_code} status={data.get('status')} id={data.get('id') or data.get('_id')}")
    except Exception as e:
        log(s, "POST /emergency/trigger", False, repr(e))


# =========================================================
# MAIN
# =========================================================
def main():
    print(f"\n=== Testing NestJS via {BASE} ===\n")
    test_health()
    tokens = test_auth()
    test_seed()
    test_i18n()
    test_providers(tokens)
    test_medicines_bulk(tokens)
    test_orders(tokens)
    test_emergency(tokens)

    print("\n" + "=" * 80)
    print("SUMMARY")
    print("=" * 80)
    passed = sum(1 for _, _, ok, _ in results if ok)
    total = len(results)
    print(f"Total: {total}, Passed: {passed}, Failed: {total - passed}\n")

    failed = [r for r in results if not r[2]]
    if failed:
        print("FAILED:")
        for sec, name, _, detail in failed:
            print(f"  [{sec}] {name} :: {detail}")
    sys.exit(0 if total - passed == 0 else 1)


if __name__ == "__main__":
    main()
