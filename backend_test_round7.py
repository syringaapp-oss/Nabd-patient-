#!/usr/bin/env python3
"""
Round 7 backend tests:
A) Support Requests
B) Patient Settings
C) Lab Results
D) Tracking IDs (LAB/HC/SUP/RES)
E) Enhanced Reminders schema
F) Regression
"""
import os, re, json, sys
import requests

BASE = os.environ.get("BACKEND_URL", "https://flutter-pharmacy.preview.emergentagent.com").rstrip("/") + "/api/v2"
PATIENT = {"phone": "+966509999999", "password": "Test@123"}
ADMIN = {"phone": "+966500000000", "password": "Admin@123"}

REG_SUP = re.compile(r"^SUP-\d{4}-[A-Z2-9]{5}$")
REG_LAB = re.compile(r"^LAB-\d{4}-[A-Z2-9]{5}$")
REG_HC = re.compile(r"^HC-\d{4}-[A-Z2-9]{5}$")
REG_RES = re.compile(r"^RES-\d{4}-[A-Z2-9]{5}$")
REG_GEN = re.compile(r"^[A-Z]+-\d{4}-[A-Z2-9]{5}$")

results = []  # (name, ok, code, snippet)

def short(o):
    try:
        s = json.dumps(o, ensure_ascii=False)
    except Exception:
        s = str(o)
    return s[:200]

def rec(name, ok, code, body):
    sym = "PASS" if ok else "FAIL"
    print(f"[{sym}] {name} (HTTP {code}) :: {short(body)}")
    results.append((name, ok, code, short(body)))

def login(creds):
    r = requests.post(f"{BASE}/auth/login", json=creds, timeout=20)
    j = r.json() if r.headers.get("content-type","").startswith("application/json") else {}
    tok = j.get("access_token") or j.get("token")
    return tok, j

def H(tok):
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}


def main():
    # AUTH
    tok, login_resp = login(PATIENT)
    if not tok:
        print("FATAL: patient login failed:", login_resp)
        sys.exit(1)
    print("Patient login OK. token len=", len(tok))

    h = H(tok)

    # ============== A) SUPPORT REQUESTS ==============
    # 1) create
    payload1 = {"category": "TECHNICAL", "subject": "Test issue", "message": "Cannot login"}
    r = requests.post(f"{BASE}/support/requests", headers=h, json=payload1)
    body = r.json() if r.text else {}
    ok = r.status_code in (200, 201) and bool(REG_SUP.match(body.get("tracking_id",""))) and body.get("status") == "OPEN" and isinstance(body.get("thread"), list) and len(body["thread"]) >= 1 and body.get("id")
    rec("A1 POST /support/requests creates OPEN with SUP tracking_id and thread", ok, r.status_code, body)
    sup_id = body.get("id")
    sup_tracking = body.get("tracking_id")

    # 2) missing subject -> 400
    r = requests.post(f"{BASE}/support/requests", headers=h, json={"category": "TECHNICAL", "message": "no subject"})
    rec("A2 POST /support/requests without subject -> 400", r.status_code == 400, r.status_code, safe_json(r))

    # 3) mine includes it
    r = requests.get(f"{BASE}/support/requests/mine", headers=h)
    lst = r.json() if r.text else []
    found = any(x.get("id") == sup_id for x in lst) if isinstance(lst, list) else False
    rec("A3 GET /support/requests/mine includes new request", r.status_code == 200 and found, r.status_code, lst[:1] if isinstance(lst, list) else lst)

    # 4) get one
    r = requests.get(f"{BASE}/support/requests/{sup_id}", headers=h)
    body = r.json() if r.text else {}
    rec("A4 GET /support/requests/:id (owner)", r.status_code == 200 and body.get("id") == sup_id, r.status_code, body)

    # 5) reply -> thread grows
    r = requests.post(f"{BASE}/support/requests/{sup_id}/reply", headers=h, json={"message": "Update from user"})
    body = r.json() if r.text else {}
    thread_len = len(body.get("thread", [])) if isinstance(body, dict) else 0
    rec("A5 POST /support/requests/:id/reply thread length grows to 2", r.status_code in (200, 201) and thread_len >= 2, r.status_code, body)

    # 6) admin list
    r = requests.get(f"{BASE}/support/admin/requests", headers=h)
    lst = r.json() if r.text else []
    rec("A6 GET /support/admin/requests returns array", r.status_code == 200 and isinstance(lst, list), r.status_code, (lst[:1] if isinstance(lst, list) else lst))

    # 7) PATCH admin status -> IN_PROGRESS
    r = requests.patch(f"{BASE}/support/admin/requests/{sup_id}", headers=h, json={"status": "IN_PROGRESS"})
    body = r.json() if r.text else {}
    rec("A7 PATCH /support/admin/requests/:id status=IN_PROGRESS", r.status_code == 200 and body.get("status") == "IN_PROGRESS", r.status_code, body)

    # 8) PATCH invalid status -> 400
    r = requests.patch(f"{BASE}/support/admin/requests/{sup_id}", headers=h, json={"status": "INVALID"})
    rec("A8 PATCH /support/admin/requests/:id status=INVALID -> 400", r.status_code == 400, r.status_code, safe_json(r))

    # ============== B) PATIENT SETTINGS ==============
    # 9) GET defaults
    r = requests.get(f"{BASE}/support/settings", headers=h)
    body = r.json() if r.text else {}
    # Note: this user already exists from prior runs; settings may be auto-created from default.
    expected_keys = ["language", "theme", "calendar", "notifications_enabled", "notif_reminders", "notif_orders", "notif_appointments", "notif_lab_results"]
    has_all = all(k in body for k in expected_keys)
    rec("B9 GET /support/settings has all default keys", r.status_code == 200 and has_all, r.status_code, body)

    # 10) PATCH theme=dark
    r = requests.patch(f"{BASE}/support/settings", headers=h, json={"theme": "dark"})
    body = r.json() if r.text else {}
    rec("B10 PATCH /support/settings theme=dark", r.status_code == 200 and body.get("theme") == "dark", r.status_code, body)

    # 11) PATCH language=en, calendar=hijri
    r = requests.patch(f"{BASE}/support/settings", headers=h, json={"language": "en", "calendar": "hijri"})
    body = r.json() if r.text else {}
    rec("B11 PATCH /support/settings language=en calendar=hijri", r.status_code == 200 and body.get("language") == "en" and body.get("calendar") == "hijri", r.status_code, body)

    # 12) PATCH expo_push_token
    push_token = "ExponentPushToken[abc123]"
    r = requests.patch(f"{BASE}/support/settings", headers=h, json={"expo_push_token": push_token})
    body = r.json() if r.text else {}
    rec("B12 PATCH /support/settings expo_push_token stored", r.status_code == 200 and body.get("expo_push_token") == push_token, r.status_code, body)

    # 13) GET again - persistence
    r = requests.get(f"{BASE}/support/settings", headers=h)
    body = r.json() if r.text else {}
    ok = r.status_code == 200 and body.get("theme") == "dark" and body.get("language") == "en" and body.get("calendar") == "hijri" and body.get("expo_push_token") == push_token
    rec("B13 GET /support/settings persisted (theme=dark,lang=en,cal=hijri,token)", ok, r.status_code, body)

    # ============== C) LAB RESULTS ==============
    # Prereq: create a lab booking
    rs = requests.get(f"{BASE}/labs/services", headers=h)
    svcs = rs.json() if rs.text else []
    svc_id = svcs[0]["id"] if isinstance(svcs, list) and svcs else None
    booking_payload = {
        "items": [{"service_id": svc_id}],
        "scheduled_at": "2026-06-15T10:00:00Z",
        "location_type": "home",
        "address": {"address": "Riyadh", "lat": 24.7136, "lng": 46.6753, "city": "الرياض"},
        "contact": {"name": "T", "phone": "+966500000000"},
        "payment_method": "cash",
    }
    r = requests.post(f"{BASE}/labs/bookings", headers=h, json=booking_payload)
    body = r.json() if r.text else {}
    has_lab_tid = bool(REG_LAB.match(body.get("tracking_id", "")))
    booking_id = body.get("id")
    rec("C14 POST /labs/bookings returns id+LAB tracking_id", r.status_code in (200,201) and booking_id and has_lab_tid, r.status_code, body)
    lab_tracking = body.get("tracking_id")

    # 15) STRUCTURED normal
    rp = {"booking_id": booking_id, "type": "STRUCTURED", "service_name_ar": "تحليل دم",
          "entries": [{"name_ar": "هيموجلوبين", "value": "15", "unit": "g/dL", "ref_low": 12, "ref_high": 17}]}
    r = requests.post(f"{BASE}/lab-results", headers=h, json=rp)
    body = r.json() if r.text else {}
    e0 = (body.get("entries") or [{}])[0]
    ok = r.status_code in (200, 201) and bool(REG_RES.match(body.get("tracking_id",""))) and e0.get("flag") == "normal" and body.get("critical") == False
    rec("C15 POST /lab-results STRUCTURED normal (flag=normal, critical=false)", ok, r.status_code, body)
    res1_id = body.get("id")
    res1_tracking = body.get("tracking_id")

    # 16) critical
    rp = {"booking_id": booking_id, "type": "STRUCTURED", "service_name_ar": "X",
          "entries": [{"name_ar": "X", "value": "30", "ref_high": 17}]}
    r = requests.post(f"{BASE}/lab-results", headers=h, json=rp)
    body = r.json() if r.text else {}
    e0 = (body.get("entries") or [{}])[0]
    ok = r.status_code in (200,201) and e0.get("flag") == "critical" and body.get("critical") == True
    rec("C16 POST /lab-results STRUCTURED critical (30>1.5*17)", ok, r.status_code, body)
    res2_id = body.get("id")

    # 17) high
    rp = {"booking_id": booking_id, "type": "STRUCTURED", "service_name_ar": "Y",
          "entries": [{"name_ar": "Y", "value": "20", "ref_low": 12, "ref_high": 17}]}
    r = requests.post(f"{BASE}/lab-results", headers=h, json=rp)
    body = r.json() if r.text else {}
    e0 = (body.get("entries") or [{}])[0]
    ok = r.status_code in (200,201) and e0.get("flag") == "high" and body.get("critical") == False
    rec("C17 POST /lab-results STRUCTURED high (20>17 but not >25.5)", ok, r.status_code, body)

    # 18) PDF
    rp = {"booking_id": booking_id, "type": "PDF", "service_name_ar": "PDF report",
          "attachments": [{"name": "r.pdf", "base64": "dGVzdA==", "mime": "application/pdf"}]}
    r = requests.post(f"{BASE}/lab-results", headers=h, json=rp)
    body = r.json() if r.text else {}
    rec("C18 POST /lab-results PDF", r.status_code in (200, 201) and body.get("id"), r.status_code, body)

    # 19) RADIOLOGY
    rp = {"booking_id": booking_id, "type": "RADIOLOGY", "service_name_ar": "Chest XR",
          "findings": "normal", "impression": "no abnormality", "recommendations": "follow-up in 6 months"}
    r = requests.post(f"{BASE}/lab-results", headers=h, json=rp)
    body = r.json() if r.text else {}
    rec("C19 POST /lab-results RADIOLOGY", r.status_code in (200, 201) and body.get("id"), r.status_code, body)

    # 20) GET /lab-results/mine
    r = requests.get(f"{BASE}/lab-results/mine", headers=h)
    body = r.json() if r.text else []
    rec("C20 GET /lab-results/mine returns >=4 results", r.status_code == 200 and isinstance(body, list) and len(body) >= 4, r.status_code, body[:1] if isinstance(body, list) else body)

    # 21) GET by-booking
    r = requests.get(f"{BASE}/lab-results/by-booking/{booking_id}", headers=h)
    body = r.json() if r.text else []
    all_match = all(x.get("booking_id") == booking_id for x in body) if isinstance(body, list) else False
    rec("C21 GET /lab-results/by-booking/:bid filters correctly", r.status_code == 200 and isinstance(body, list) and len(body) >= 4 and all_match, r.status_code, body[:1] if isinstance(body, list) else body)

    # 22) GET single result -> marks viewed_by_patient
    r = requests.get(f"{BASE}/lab-results/{res1_id}", headers=h)
    body = r.json() if r.text else {}
    ok = r.status_code == 200 and body.get("viewed_by_patient") == True and body.get("patient_viewed_at")
    rec("C22 GET /lab-results/:id marks viewed_by_patient=true", ok, r.status_code, body)

    # 23) Booking now REPORTED with reports[]
    r = requests.get(f"{BASE}/labs/bookings/{booking_id}", headers=h)
    body = r.json() if r.text else {}
    reps = body.get("reports") or []
    has_refs = isinstance(reps, list) and len(reps) >= 4 and all(rp.get("result_id") and rp.get("tracking_id") for rp in reps)
    rec("C23 GET /labs/bookings/:id state=REPORTED and reports[] populated", r.status_code == 200 and body.get("state") == "REPORTED" and has_refs, r.status_code, body)

    # ============== D) TRACKING IDS ==============
    # 24) home-care booking includes HC tracking_id
    hcs = requests.get(f"{BASE}/home-care/services", headers=h)
    svcs2 = hcs.json() if hcs.text else []
    hc_svc_id = svcs2[0]["id"] if isinstance(svcs2, list) and svcs2 else None
    hc_payload = {
        "service_id": hc_svc_id,
        "scheduled_at": "2026-06-15T10:00:00Z",
        "contact": {"name": "T", "phone": "+966500000000"},
        "address": {"address": "Riyadh", "lat": 24.7136, "lng": 46.6753, "city": "الرياض"},
        "sessions_count": 1,
    }
    r = requests.post(f"{BASE}/home-care/bookings", headers=h, json=hc_payload)
    body = r.json() if r.text else {}
    hc_tracking = body.get("tracking_id")
    rec("D24 POST /home-care/bookings includes HC tracking_id", r.status_code in (200,201) and bool(REG_HC.match(hc_tracking or "")), r.status_code, body)

    # 25) Uniqueness across SUP, LAB, RES, HC
    all_tids = [sup_tracking, lab_tracking, res1_tracking, hc_tracking]
    all_tids_clean = [t for t in all_tids if t]
    unique = len(set(all_tids_clean)) == len(all_tids_clean)
    valid_fmt = all(REG_GEN.match(t) for t in all_tids_clean)
    rec(f"D25 Tracking IDs unique and well-formed: {all_tids_clean}", unique and valid_fmt and len(all_tids_clean) == 4, 0, all_tids_clean)

    # ============== E) ENHANCED REMINDERS ==============
    # 26) POST /health/reminders with new fields
    rp = {"medicine_name_ar": "أوميجا 3", "dose": "1 كبسولة", "times": ["09:00", "21:00"],
          "duration_days": 30, "dosage_count": 1, "dosage_form": "capsule"}
    r = requests.post(f"{BASE}/health/reminders", headers=h, json=rp)
    body = r.json() if r.text else {}
    # check fields
    end_date_set = bool(body.get("end_date"))
    ok = (r.status_code in (200,201)
          and body.get("duration_days") == 30
          and body.get("dosage_count") == 1
          and body.get("dosage_form") == "capsule"
          and end_date_set)
    rec("E26 POST /health/reminders with duration_days/dosage_count/dosage_form/end_date", ok, r.status_code, body)
    rem_id = body.get("id")

    # 27) GET /health/reminders?active=1 includes new fields
    r = requests.get(f"{BASE}/health/reminders?active=1", headers=h)
    lst = r.json() if r.text else []
    found = None
    if isinstance(lst, list):
        for x in lst:
            if x.get("id") == rem_id:
                found = x; break
    ok = (r.status_code == 200 and found is not None
          and found.get("duration_days") == 30
          and found.get("dosage_count") == 1
          and found.get("dosage_form") == "capsule")
    rec("E27 GET /health/reminders?active=1 includes new fields", ok, r.status_code, found or (lst[:1] if isinstance(lst, list) else lst))

    # ============== F) REGRESSION ==============
    # 28) /labs/services
    r = requests.get(f"{BASE}/labs/services")
    body = r.json() if r.text else []
    rec("F28 GET /labs/services >=25", r.status_code == 200 and isinstance(body, list) and len(body) >= 25, r.status_code, f"count={len(body) if isinstance(body, list) else 'n/a'}")

    # 29) /home-care/services
    r = requests.get(f"{BASE}/home-care/services")
    body = r.json() if r.text else []
    rec("F29 GET /home-care/services count=17", r.status_code == 200 and isinstance(body, list) and len(body) == 17, r.status_code, f"count={len(body) if isinstance(body, list) else 'n/a'}")

    # 30) /health/vitals/latest
    r = requests.get(f"{BASE}/health/vitals/latest", headers=h)
    body = r.json() if r.text else {}
    rec("F30 GET /health/vitals/latest returns 200", r.status_code == 200 and isinstance(body, (dict, list)), r.status_code, body)

    # SUMMARY
    print("\n" + "="*80)
    passed = sum(1 for _, ok, *_ in results if ok)
    print(f"TOTAL: {passed}/{len(results)} passed")
    print("="*80)
    for name, ok, code, snip in results:
        sym = "✅" if ok else "❌"
        print(f"{sym} [{code}] {name}")


def safe_json(r):
    try:
        return r.json()
    except Exception:
        return r.text[:200]


if __name__ == "__main__":
    main()
