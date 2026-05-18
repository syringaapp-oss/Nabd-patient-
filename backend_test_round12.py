#!/usr/bin/env python3
"""
Round 12 backend tests — Radiology, Medical Reports, Lab Lifecycle, Timeline, Notifications.
Run: python3 /app/backend_test_round12.py
"""
import json
import sys
import time
import uuid
from datetime import datetime, timedelta, timezone
import requests

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"
PATIENT_CREDS = {"phone": "+966509999999", "password": "Test@123"}
ADMIN_CREDS = {"phone": "+966500000000", "password": "Admin@123"}

PASS = []
FAIL = []


def ok(name, cond, detail=""):
    if cond:
        PASS.append(name)
        print(f"✅ {name}")
    else:
        FAIL.append((name, detail))
        print(f"❌ {name}  | {detail}")


def login(creds):
    r = requests.post(f"{BASE}/auth/login", json=creds, timeout=20)
    if r.status_code not in (200, 201):
        raise SystemExit(f"login failed: {r.status_code} {r.text}")
    data = r.json()
    return data["token"], data["user"]


def h(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def register_second_patient():
    """Create a fresh second patient for privacy tests."""
    suffix = str(uuid.uuid4())[:8]
    phone = "+96650" + str(int(time.time()) % 100000000).zfill(8)
    payload = {
        "phone": phone,
        "password": "Test@123",
        "full_name": "Second Patient",
        "name": "Second Patient",
    }
    r = requests.post(f"{BASE}/auth/register", json=payload, timeout=20)
    if r.status_code not in (200, 201):
        # try login if account exists
        r = requests.post(f"{BASE}/auth/login", json={"phone": phone, "password": "Test@123"}, timeout=20)
    data = r.json()
    return data.get("token"), data.get("user", {})


def main():
    print("=" * 72)
    print(f"ROUND 12 BACKEND TESTS  -  {BASE}")
    print("=" * 72)

    # ---- AUTH ----
    pat_token, pat_user = login(PATIENT_CREDS)
    adm_token, adm_user = login(ADMIN_CREDS)
    print(f"Patient id={pat_user.get('id')} role={pat_user.get('role')}")
    print(f"Admin   id={adm_user.get('id')} role={adm_user.get('role')}")

    # Second patient (privacy tests)
    p2_token, p2_user = register_second_patient()
    ok("Second patient created", bool(p2_token))

    # ============================================================
    # 1) RADIOLOGY MODULE
    # ============================================================
    print("\n--- 1. RADIOLOGY ---")
    r = requests.get(f"{BASE}/radiology/services", timeout=15)
    services = r.json() if r.ok else []
    ok("GET /radiology/services public 200", r.status_code == 200, f"code={r.status_code}")
    ok("Radiology services ~17 items", isinstance(services, list) and 15 <= len(services) <= 25, f"count={len(services) if isinstance(services, list) else 'N/A'}")
    allowed_mods = {"xray", "ct", "mri", "ultrasound", "mammography", "dexa", "fluoroscopy", "pet"}
    bad_mod = [s for s in services if s.get("modality") not in allowed_mods]
    ok("All modalities in allowed set", not bad_mod, f"bad={[s.get('modality') for s in bad_mod][:5]}")
    bad_cat = [s for s in services if s.get("category") == "imaging"]
    ok("No category='imaging' in radiology services", not bad_cat, f"found={len(bad_cat)}")

    r = requests.get(f"{BASE}/radiology/services", params={"modality": "xray"}, timeout=15)
    xray_items = r.json() if r.ok else []
    ok("Filter modality=xray returns only xray", r.ok and xray_items and all(s.get("modality") == "xray" for s in xray_items),
       f"count={len(xray_items)}")

    r = requests.get(f"{BASE}/radiology/services", params={"search": "صدر"}, timeout=15)
    chest_items = r.json() if r.ok else []
    ok("Search=صدر ≥1 result", r.ok and len(chest_items) >= 1, f"count={len(chest_items)}")

    r = requests.get(f"{BASE}/radiology/modalities", timeout=15)
    mods = r.json() if r.ok else []
    expected_mods = {"xray", "ct", "mri", "ultrasound", "mammography", "dexa"}
    seen_mods = {m.get("slug") for m in mods}
    ok("Modalities endpoint has 6 modalities", expected_mods.issubset(seen_mods), f"seen={seen_mods}")
    ok("Each modality has slug+count", all("slug" in m and "count" in m for m in mods))

    sid = services[0]["id"] if services else None
    if sid:
        r = requests.get(f"{BASE}/radiology/services/{sid}", timeout=15)
        ok("GET /radiology/services/:id 200", r.ok and r.json().get("id") == sid, f"code={r.status_code}")

    # ---- Create radiology booking ----
    chest_svc = next((s for s in services if "صدر" in s.get("name_ar", "")), services[0] if services else None)
    scheduled = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat().replace("+00:00", "Z")
    booking_payload = {
        "items": [{"service_id": chest_svc["id"]}],
        "scheduled_at": scheduled,
        "location_type": "facility",
        "contact": {"name": "محمد الأحمد", "phone": "+966509999999"},
        "instructions": "test",
    }
    r = requests.post(f"{BASE}/radiology/bookings", headers=h(pat_token), json=booking_payload, timeout=20)
    booking = r.json() if r.ok else {}
    ok("POST /radiology/bookings (patient) 201", r.status_code in (200, 201), f"code={r.status_code} body={r.text[:200]}")
    ok("Booking state=PENDING", booking.get("state") == "PENDING")
    ok("tracking_id starts with RAD-", str(booking.get("tracking_id", "")).startswith("RAD-"), f"tid={booking.get('tracking_id')}")
    booking_id = booking.get("id")

    # Mine
    r = requests.get(f"{BASE}/radiology/bookings/mine", headers=h(pat_token), timeout=15)
    mine = r.json() if r.ok else []
    ok("GET /radiology/bookings/mine includes new booking",
       r.ok and any(b.get("id") == booking_id for b in mine))

    # Owner can read
    r = requests.get(f"{BASE}/radiology/bookings/{booking_id}", headers=h(pat_token), timeout=15)
    ok("GET /radiology/bookings/:id (owner) 200", r.ok and r.json().get("id") == booking_id)

    # Privacy: second patient → 404
    if p2_token:
        r = requests.get(f"{BASE}/radiology/bookings/{booking_id}", headers=h(p2_token), timeout=15)
        ok("GET booking by different patient → 404", r.status_code == 404, f"code={r.status_code}")

    # Transition: patient forbidden
    r = requests.patch(f"{BASE}/radiology/bookings/{booking_id}/state", headers=h(pat_token), json={"state": "CONFIRMED"}, timeout=15)
    ok("PATCH state by patient → 403", r.status_code == 403, f"code={r.status_code}")

    # Admin transitions
    initial_history_len = len(booking.get("state_history", []))
    for st in ["CONFIRMED", "SCHEDULED", "IN_PROGRESS", "COMPLETED"]:
        r = requests.patch(f"{BASE}/radiology/bookings/{booking_id}/state", headers=h(adm_token), json={"state": st}, timeout=15)
        ok(f"PATCH state -> {st} (admin) 200", r.status_code == 200 and r.json().get("state") == st, f"code={r.status_code} body={r.text[:200]}")

    # Verify state_history grew by 4
    r = requests.get(f"{BASE}/radiology/bookings/{booking_id}", headers=h(pat_token), timeout=15)
    final_history_len = len(r.json().get("state_history", [])) if r.ok else 0
    ok("state_history grew by ≥4 entries", final_history_len >= initial_history_len + 4, f"start={initial_history_len} end={final_history_len}")

    # Invalid transition: try going back e.g. SCHEDULED → REPORT_PUBLISHED skipping COMPLETED.
    # But booking is now COMPLETED; let's test the invalid by creating a fresh booking at SCHEDULED state and skipping.
    # Simpler: with current=COMPLETED, allowed=[REPORT_PUBLISHED]. Try invalid transition COMPLETED -> SCHEDULED.
    r = requests.patch(f"{BASE}/radiology/bookings/{booking_id}/state", headers=h(adm_token), json={"state": "SCHEDULED"}, timeout=15)
    ok("Invalid transition (COMPLETED→SCHEDULED) → 400", r.status_code == 400, f"code={r.status_code}")

    # Publish report
    rep_body = {
        "findings": "الرئتان طبيعيتان",
        "impression": "طبيعي",
        "recommendations": "متابعة دورية",
        "critical": False,
    }
    r = requests.post(f"{BASE}/radiology/bookings/{booking_id}/publish-report", headers=h(adm_token), json=rep_body, timeout=20)
    rep = r.json() if r.ok else {}
    ok("POST publish-report 201", r.status_code in (200, 201), f"code={r.status_code} body={r.text[:200]}")
    ok("Report.source == radiology", rep.get("source") == "radiology")
    ok("Report.type == RADIOLOGY", rep.get("type") == "RADIOLOGY")
    ok("Report.tracking_id starts with RES-", str(rep.get("tracking_id", "")).startswith("RES-"), f"tid={rep.get('tracking_id')}")

    # Booking auto-moved
    r = requests.get(f"{BASE}/radiology/bookings/{booking_id}", headers=h(pat_token), timeout=15)
    booking_after = r.json() if r.ok else {}
    ok("Booking state=REPORT_PUBLISHED after publish", booking_after.get("state") == "REPORT_PUBLISHED", f"state={booking_after.get('state')}")
    ok("booking.reports has 1 entry", len(booking_after.get("reports", [])) == 1, f"len={len(booking_after.get('reports', []))}")

    # Cancel idempotent on REPORT_PUBLISHED (should be no-op)
    r = requests.post(f"{BASE}/radiology/bookings/{booking_id}/cancel", headers=h(pat_token), timeout=15)
    ok("Cancel REPORT_PUBLISHED is no-op",
       r.status_code in (200, 201) and r.json().get("state") == "REPORT_PUBLISHED",
       f"code={r.status_code} state={r.json().get('state') if r.ok else 'N/A'}")

    # Cancel a fresh booking (PENDING)
    r = requests.post(f"{BASE}/radiology/bookings", headers=h(pat_token), json=booking_payload, timeout=20)
    fresh_bkg = r.json() if r.ok else {}
    fresh_id = fresh_bkg.get("id")
    ok("Created fresh booking for cancel test", bool(fresh_id))
    r = requests.post(f"{BASE}/radiology/bookings/{fresh_id}/cancel", headers=h(pat_token), timeout=15)
    ok("Cancel fresh booking → CANCELLED", r.ok and r.json().get("state") == "CANCELLED", f"code={r.status_code}")

    # ============================================================
    # 2) MEDICAL REPORTS
    # ============================================================
    print("\n--- 2. MEDICAL REPORTS ---")
    mr_payload = {
        "patient_id": pat_user["id"],
        "title_ar": "تقرير استشارة",
        "report_type": "consultation_note",
        "summary": "استشارة عامة - الحالة مستقرة",
        "diagnosis": "ضغط دم طبيعي",
        "critical": False,
        "doctor_name": "د. أحمد",
        "body": "نص التقرير الكامل",
    }
    r = requests.post(f"{BASE}/medical-reports", headers=h(adm_token), json=mr_payload, timeout=15)
    mr = r.json() if r.ok else {}
    ok("POST /medical-reports (admin) 201", r.status_code in (200, 201), f"code={r.status_code} body={r.text[:200]}")
    ok("MR tracking_id starts with MR-", str(mr.get("tracking_id", "")).startswith("MR-"), f"tid={mr.get('tracking_id')}")
    mr_id = mr.get("id")

    # As patient → 403
    r = requests.post(f"{BASE}/medical-reports", headers=h(pat_token), json=mr_payload, timeout=15)
    ok("POST /medical-reports (patient) → 403", r.status_code == 403, f"code={r.status_code}")

    # Without title_ar → 400
    bad_mr = {**mr_payload}
    bad_mr.pop("title_ar")
    r = requests.post(f"{BASE}/medical-reports", headers=h(adm_token), json=bad_mr, timeout=15)
    ok("POST without title_ar → 400", r.status_code == 400, f"code={r.status_code}")

    # Mine
    r = requests.get(f"{BASE}/medical-reports/mine", headers=h(pat_token), timeout=15)
    mr_list = r.json() if r.ok else []
    ok("GET /medical-reports/mine includes new one",
       r.ok and any(m.get("id") == mr_id for m in mr_list))
    sample = next((m for m in mr_list if m.get("id") == mr_id), {})
    ok("List view excludes body field", "body" not in sample, f"keys={list(sample.keys())[:8]}")

    # Filter by type
    r = requests.get(f"{BASE}/medical-reports/mine", headers=h(pat_token), params={"type": "consultation_note"}, timeout=15)
    typed = r.json() if r.ok else []
    ok("Filter type=consultation_note returns it",
       any(m.get("id") == mr_id for m in typed) and all(m.get("report_type") == "consultation_note" for m in typed))

    # Search q
    r = requests.get(f"{BASE}/medical-reports/mine", headers=h(pat_token), params={"q": "استشارة"}, timeout=15)
    searched = r.json() if r.ok else []
    ok("Search q=استشارة returns it", any(m.get("id") == mr_id for m in searched))

    # By id (with body)
    r = requests.get(f"{BASE}/medical-reports/{mr_id}", headers=h(pat_token), timeout=15)
    one = r.json() if r.ok else {}
    ok("GET /medical-reports/:id returns full body", r.ok and one.get("body") == "نص التقرير الكامل")
    # Second fetch should have viewed_by_patient=true
    r = requests.get(f"{BASE}/medical-reports/{mr_id}", headers=h(pat_token), timeout=15)
    one2 = r.json() if r.ok else {}
    ok("Second fetch sets viewed_by_patient=true", one2.get("viewed_by_patient") is True)

    # Privacy: 2nd patient → 404
    if p2_token:
        r = requests.get(f"{BASE}/medical-reports/{mr_id}", headers=h(p2_token), timeout=15)
        ok("GET MR by different patient → 404", r.status_code == 404, f"code={r.status_code}")

    # Track by tracking_id
    tid = mr.get("tracking_id")
    r = requests.get(f"{BASE}/medical-reports/track/{tid}", headers=h(pat_token), timeout=15)
    ok("GET /medical-reports/track/:tid 200", r.ok and r.json().get("id") == mr_id, f"code={r.status_code}")

    # Critical MR → notification
    crit_payload = {**mr_payload, "title_ar": "تقرير حرج", "critical": True, "summary": "حالة طارئة"}
    r = requests.post(f"{BASE}/medical-reports", headers=h(adm_token), json=crit_payload, timeout=15)
    crit_mr = r.json() if r.ok else {}
    crit_mr_id = crit_mr.get("id")
    ok("Critical MR created", r.status_code in (200, 201) and crit_mr_id)

    # ============================================================
    # 3) LAB BOOKING LIFECYCLE EXPANSION
    # ============================================================
    print("\n--- 3. LAB BOOKING LIFECYCLE ---")
    r = requests.get(f"{BASE}/labs/services", timeout=15)
    lab_svcs = r.json() if r.ok else []
    imaging_in_labs = [s for s in lab_svcs if s.get("category") == "imaging" or s.get("sample_type") == "imaging"]
    ok("GET /labs/services has NO imaging entries", not imaging_in_labs, f"found={len(imaging_in_labs)}")
    ok("Labs services list non-empty", len(lab_svcs) > 0, f"count={len(lab_svcs)}")

    lab_svc = lab_svcs[0] if lab_svcs else None
    lab_booking_payload = {
        "items": [{"service_id": lab_svc["id"]}],
        "scheduled_at": (datetime.now(timezone.utc) + timedelta(days=2)).isoformat().replace("+00:00", "Z"),
        "location_type": "facility",
        "contact": {"name": "محمد الأحمد", "phone": "+966509999999"},
    }
    r = requests.post(f"{BASE}/labs/bookings", headers=h(pat_token), json=lab_booking_payload, timeout=20)
    lab_bkg = r.json() if r.ok else {}
    lab_bkg_id = lab_bkg.get("id")
    ok("POST /labs/bookings 201", r.status_code in (200, 201) and lab_bkg_id, f"code={r.status_code} body={r.text[:200]}")
    initial_lab_hist = len(lab_bkg.get("state_history", []))

    for st in ["CONFIRMED", "SAMPLE_COLLECTED", "PROCESSING", "RESULT_READY", "REPORTED"]:
        r = requests.patch(f"{BASE}/labs/bookings/{lab_bkg_id}/state", headers=h(adm_token), json={"state": st}, timeout=15)
        ok(f"PATCH lab state -> {st} (admin) 200", r.status_code == 200 and r.json().get("state") == st, f"code={r.status_code} body={r.text[:200]}")

    r = requests.get(f"{BASE}/labs/bookings/{lab_bkg_id}", headers=h(pat_token), timeout=15)
    after_lab = r.json() if r.ok else {}
    ok("Lab state_history grew by ≥5", len(after_lab.get("state_history", [])) >= initial_lab_hist + 5,
       f"start={initial_lab_hist} end={len(after_lab.get('state_history', []))}")

    # Invalid skip: fresh booking then try CONFIRMED → RESULT_READY
    r = requests.post(f"{BASE}/labs/bookings", headers=h(pat_token), json=lab_booking_payload, timeout=20)
    lab2 = r.json() if r.ok else {}
    lab2_id = lab2.get("id")
    r = requests.patch(f"{BASE}/labs/bookings/{lab2_id}/state", headers=h(adm_token), json={"state": "CONFIRMED"}, timeout=15)
    ok("Lab fresh -> CONFIRMED", r.status_code == 200)
    r = requests.patch(f"{BASE}/labs/bookings/{lab2_id}/state", headers=h(adm_token), json={"state": "RESULT_READY"}, timeout=15)
    ok("Lab CONFIRMED -> RESULT_READY (invalid skip) → 400", r.status_code == 400, f"code={r.status_code}")

    # ============================================================
    # 4) UNIFIED TIMELINE
    # ============================================================
    print("\n--- 4. TIMELINE ---")
    r = requests.get(f"{BASE}/timeline", headers=h(pat_token), params={"limit": 50}, timeout=20)
    tl = r.json() if r.ok else {}
    events = tl.get("events", [])
    ok("GET /timeline 200", r.ok, f"code={r.status_code}")
    kinds = {e.get("kind") for e in events}
    print(f"   timeline kinds: {kinds}")
    for needed in ["lab", "radiology", "radiology_report", "medical_report"]:
        ok(f"Timeline contains kind '{needed}'", needed in kinds, f"all={kinds}")
    # lab_result only if there are lab results created (we didn't create one; lab transitions don't auto-create LabResult). Skip strict.
    ok("Timeline events have unified_status",
       all("unified_status" in e for e in events))
    ok("Timeline events have links populated", all(isinstance(e.get("links"), dict) for e in events))

    # Filter by kinds
    r = requests.get(f"{BASE}/timeline", headers=h(pat_token), params={"kinds": "radiology,radiology_report", "limit": 50}, timeout=20)
    tl2 = r.json() if r.ok else {}
    ev2 = tl2.get("events", [])
    kinds2 = {e.get("kind") for e in ev2}
    ok("Timeline ?kinds=radiology,radiology_report returns only those",
       kinds2.issubset({"radiology", "radiology_report"}) and kinds2,
       f"got={kinds2}")

    # Summary
    r = requests.get(f"{BASE}/timeline/summary", headers=h(pat_token), timeout=15)
    summary = r.json() if r.ok else {}
    ok("Summary has radiology ≥1", summary.get("radiology", 0) >= 1, f"summary={summary}")
    ok("Summary has radiology_reports ≥1", summary.get("radiology_reports", 0) >= 1)
    ok("Summary has medical_reports ≥1", summary.get("medical_reports", 0) >= 1)

    # ============================================================
    # 5) NOTIFICATIONS
    # ============================================================
    print("\n--- 5. NOTIFICATIONS ---")
    r = requests.get(f"{BASE}/notifications", headers=h(pat_token), timeout=15)
    notifs = r.json() if r.ok else []
    title_keys = {n.get("title_key") for n in notifs}
    print(f"   total notifications: {len(notifs)}")
    required_titles = [
        "notif.radiology_booking_created.title",
        "notif.radiology_confirmed.title",
        "notif.radiology_scheduled.title",
        "notif.radiology_in_progress.title",
        "notif.radiology_completed.title",
        "notif.radiology_report_published.title",
    ]
    for t in required_titles:
        ok(f"Notification '{t}' present", t in title_keys)

    # Critical medical report
    ok("notif.medical_report_critical.title present", "notif.medical_report_critical.title" in title_keys,
       f"all_med_keys={[k for k in title_keys if 'medical_report' in str(k)]}")
    crit_notif = next((n for n in notifs if n.get("title_key") == "notif.medical_report_critical.title"), None)
    if crit_notif:
        ok("Critical MR notif priority=critical",
           crit_notif.get("priority") == "critical" or crit_notif.get("priority") == "CRITICAL",
           f"got={crit_notif.get('priority')}")

    # Action route shape
    routes_ok = True
    for n in notifs[:30]:
        action = n.get("action") or {}
        route = action.get("route")
        if n.get("title_key", "").startswith("notif.radiology_") or n.get("title_key", "").startswith("notif.medical_report_"):
            if not route or not isinstance(route, str) or len(route) < 2:
                routes_ok = False
                print(f"   bad route on {n.get('title_key')}: {route}")
                break
    ok("Radiology/MR notifications have non-empty action.route", routes_ok)

    # ============================================================
    # 6) STATIC VALIDATION
    # ============================================================
    print("\n--- 6. STATIC VALIDATION ---")
    # Already verified labs has no imaging (above)
    # POST /radiology/bookings without items
    bad1 = {"scheduled_at": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat().replace("+00:00", "Z")}
    r = requests.post(f"{BASE}/radiology/bookings", headers=h(pat_token), json=bad1, timeout=15)
    ok("POST radiology booking without items[] → 400", r.status_code == 400, f"code={r.status_code}")
    # without scheduled_at
    bad2 = {"items": [{"service_id": chest_svc["id"]}]}
    r = requests.post(f"{BASE}/radiology/bookings", headers=h(pat_token), json=bad2, timeout=15)
    ok("POST radiology booking without scheduled_at → 400", r.status_code == 400, f"code={r.status_code}")
    # POST /medical-reports without patient_id
    bad3 = {"title_ar": "تقرير", "report_type": "consultation_note"}
    r = requests.post(f"{BASE}/medical-reports", headers=h(adm_token), json=bad3, timeout=15)
    ok("POST medical-reports without patient_id → 400", r.status_code == 400, f"code={r.status_code}")

    # ============================================================
    # SUMMARY
    # ============================================================
    total = len(PASS) + len(FAIL)
    print("\n" + "=" * 72)
    print(f"SUMMARY: {len(PASS)}/{total} PASS")
    print("=" * 72)
    if FAIL:
        print("\nFAILED:")
        for name, detail in FAIL:
            print(f"  ❌ {name}  |  {detail}")
    return 0 if not FAIL else 1


if __name__ == "__main__":
    sys.exit(main())
