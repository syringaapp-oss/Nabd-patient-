#!/usr/bin/env python3
"""
Care Module (Doctor Booking) — NestJS via FastAPI proxy /api/v2/care/*
Tests run against the PUBLIC preview URL only.
"""
import os
import sys
import json
import time
from datetime import datetime, timedelta, timezone

import requests

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"

PATIENT = {"phone": "+966509999999", "password": "Test@123"}
ADMIN   = {"phone": "+966500000000", "password": "Admin@123"}
DOCTOR  = {"phone": "+966544000005", "password": "Doctor@123"}

results = []  # (name, ok, detail)

def add(name, ok, detail=""):
    icon = "✅" if ok else "❌"
    print(f"{icon} {name}  {detail}")
    results.append((name, ok, detail))

def req(method, path, token=None, **kw):
    url = BASE + path
    headers = kw.pop("headers", {}) or {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    headers.setdefault("Content-Type", "application/json")
    return requests.request(method, url, headers=headers, timeout=30, **kw)

# ---------------------------------------------------------------- LOGIN
def login(creds):
    r = req("POST", "/auth/login", json=creds)
    if r.status_code not in (200, 201):
        return None, f"{r.status_code} {r.text[:200]}"
    j = r.json()
    return j.get("token"), j.get("user")

def main():
    print("=" * 80)
    print("CARE MODULE TESTS")
    print("=" * 80)

    # ---------- AUTH ----------
    patient_tok, patient_user = login(PATIENT)
    add("Auth: patient login", bool(patient_tok), f"user.role={patient_user and patient_user.get('role')}" if patient_tok else patient_user)
    admin_tok, admin_user = login(ADMIN)
    add("Auth: admin login", bool(admin_tok))
    doctor_tok, doctor_user = login(DOCTOR)
    add("Auth: doctor login (+966544000005)", bool(doctor_tok))

    if not patient_tok:
        print("Cannot proceed without patient login")
        return summarize()

    # ---------- 1. SPECIALTIES ----------
    r = req("GET", "/care/specialties")
    ok = r.status_code == 200 and isinstance(r.json(), list) and len(r.json()) >= 10
    specialties_list = r.json() if r.status_code == 200 else []
    add("1. GET /care/specialties (≥10)", ok, f"len={len(specialties_list)} status={r.status_code}")
    if specialties_list:
        sample = specialties_list[0]
        ok_shape = "specialty" in sample and "count" in sample
        add("   shape {specialty,count}", ok_shape, f"sample={sample}")

    # ---------- 2. DOCTOR LIST ----------
    r = req("GET", "/care/doctors")
    j = r.json() if r.status_code == 200 else {}
    items = j.get("items", [])
    add("2a. GET /care/doctors default", r.status_code == 200 and isinstance(items, list) and len(items) >= 10,
        f"total={j.get('total')} items_len={len(items)}")
    if items:
        d0 = items[0]
        needed = ["id", "name_ar", "specialty", "rating", "consultation_modes", "next_available_at"]
        missing = [k for k in needed if k not in d0]
        add("   item shape", not missing, f"missing={missing} keys={list(d0.keys())[:15]}")

    # service_type filters
    for st in ("clinic", "video", "home"):
        r = req("GET", f"/care/doctors?service_type={st}")
        j = r.json() if r.status_code == 200 else {}
        its = j.get("items", [])
        wrong = [i for i in its if st not in (i.get("consultation_modes") or [])]
        add(f"2b. ?service_type={st}", r.status_code == 200 and not wrong and len(its) >= 1, f"items={len(its)} wrong={len(wrong)}")

    # home expects ≥5
    r = req("GET", "/care/doctors?service_type=home&limit=50")
    j = r.json() if r.status_code == 200 else {}
    add("2c. home doctors ≥5", len(j.get("items", [])) >= 5, f"got={len(j.get('items', []))}")

    # specialty filter
    r = req("GET", "/care/doctors?specialty=أطفال")
    j = r.json() if r.status_code == 200 else {}
    its = j.get("items", [])
    add("2d. ?specialty=أطفال", r.status_code == 200 and all(i.get("specialty") == "أطفال" for i in its) and len(its) >= 1, f"items={len(its)}")

    # sort=rating
    r = req("GET", "/care/doctors?sort=rating&limit=10")
    j = r.json() if r.status_code == 200 else {}
    ratings = [i.get("rating", 0) for i in j.get("items", [])]
    add("2e. ?sort=rating desc", ratings == sorted(ratings, reverse=True) and len(ratings) > 1, f"first3={ratings[:3]}")

    # sort=price_asc
    r = req("GET", "/care/doctors?sort=price_asc&limit=10")
    j = r.json() if r.status_code == 200 else {}
    prices = [i.get("price_clinic") for i in j.get("items", [])]
    # filter None for sort check
    p_present = [p for p in prices if p is not None]
    add("2f. ?sort=price_asc", p_present == sorted(p_present), f"prices={prices[:5]}")

    # available_today
    r = req("GET", "/care/doctors?available_today=true&limit=10")
    j = r.json() if r.status_code == 200 else {}
    add("2g. ?available_today=true (non-empty)", r.status_code == 200 and len(j.get("items", [])) >= 1, f"items={len(j.get('items', []))}")

    # q search
    r = req("GET", "/care/doctors?q=قلب")
    j = r.json() if r.status_code == 200 else {}
    its = j.get("items", [])
    matches = all("قلب" in (i.get("name_ar","") + i.get("specialty","") + (i.get("hospital","") or "")) for i in its)
    add("2h. ?q=قلب", r.status_code == 200 and len(its) >= 1 and matches, f"items={len(its)}")

    # ---------- 3. DOCTOR DETAIL ----------
    # pick a clinic-supporting doctor for booking later
    r = req("GET", "/care/doctors?service_type=clinic&limit=50")
    clinic_docs = r.json().get("items", []) if r.status_code == 200 else []
    chosen = None
    for d in clinic_docs:
        if d.get("price_clinic") and "clinic" in (d.get("consultation_modes") or []):
            chosen = d
            break
    add("3. Pick clinic doctor for booking", chosen is not None, f"id={chosen and chosen.get('id')}")
    if chosen:
        r = req("GET", f"/care/doctors/{chosen['id']}")
        j = r.json() if r.status_code == 200 else {}
        needed = ["bio", "hospital", "languages", "working_hours", "next_available_at"]
        missing = [k for k in needed if k not in j]
        add("3a. GET /care/doctors/:id full shape", r.status_code == 200 and not missing, f"missing={missing}")

    r = req("GET", "/care/doctors/this_is_invalid_id_xyz")
    body = {}
    try:
        body = r.json()
    except: pass
    add("3b. invalid id → 404 doctor_not_found",
        r.status_code == 404 and "doctor_not_found" in json.dumps(body),
        f"status={r.status_code} body={str(body)[:120]}")

    # ---------- 4. SLOTS ----------
    if not chosen:
        return summarize()
    tomorrow = (datetime.now(timezone.utc) + timedelta(days=1)).date().isoformat()
    r = req("GET", f"/care/doctors/{chosen['id']}/slots?date={tomorrow}&service_type=clinic")
    j = r.json() if r.status_code == 200 else {}
    slots = j.get("slots", [])
    add("4a. slots tomorrow", r.status_code == 200 and isinstance(slots, list),
        f"slots={len(slots)} reason={j.get('reason')}")
    if slots:
        s0 = slots[0]
        ok_shape = all(k in s0 for k in ("start", "end", "label", "available"))
        # 30 min apart
        if len(slots) >= 2:
            dt0 = datetime.fromisoformat(slots[0]["start"].replace("Z","+00:00"))
            dt1 = datetime.fromisoformat(slots[1]["start"].replace("Z","+00:00"))
            diff = (dt1 - dt0).total_seconds() / 60
            add("4b. slot spacing 30min", diff == 30, f"diff={diff}min")
        # start >= now+15min
        now = datetime.now(timezone.utc)
        first_dt = datetime.fromisoformat(slots[0]["start"].replace("Z","+00:00"))
        add("4c. first slot >= now+15min", first_dt >= now + timedelta(minutes=14), f"first={first_dt.isoformat()}")
        add("4d. slot shape", ok_shape, "")

    # service not supported scenario — try home on a clinic-only doctor
    not_home = None
    for d in clinic_docs:
        if "home" not in (d.get("consultation_modes") or []):
            not_home = d
            break
    if not_home:
        r = req("GET", f"/care/doctors/{not_home['id']}/slots?date={tomorrow}&service_type=home")
        j = r.json() if r.status_code == 200 else {}
        add("4e. service_not_supported", j.get("reason") == "service_not_supported" and j.get("slots") == [],
            f"reason={j.get('reason')} slots={j.get('slots')}")

    # past date
    past = (datetime.now(timezone.utc) - timedelta(days=2)).date().isoformat()
    r = req("GET", f"/care/doctors/{chosen['id']}/slots?date={past}&service_type=clinic")
    j = r.json() if r.status_code == 200 else {}
    add("4f. past date → no_slots or empty",
        j.get("slots") == [] or j.get("reason") in ("no_slots", "closed"),
        f"reason={j.get('reason')} slots_len={len(j.get('slots') or [])}")

    # ---------- 5. SEARCH ----------
    r = req("GET", "/care/search?q=قلب")
    j = r.json() if r.status_code == 200 else {}
    add("5. GET /care/search?q=قلب",
        r.status_code == 200 and "doctors" in j and "specialties" in j,
        f"doctors={len(j.get('doctors',[]))} specialties={len(j.get('specialties',[]))}")

    # ---------- 6. APPOINTMENT LIFECYCLE ----------
    print("\n----- APPOINTMENT LIFECYCLE -----")

    # find first available slot tomorrow on chosen doctor
    avail_slot = None
    for s in slots:
        if s.get("available"):
            avail_slot = s
            break
    if not avail_slot:
        # try next available
        avail_slot_start = chosen.get("next_available_at")
        if avail_slot_start:
            avail_slot = {"start": avail_slot_start}
    add("6.prep: have available slot", bool(avail_slot), f"slot={avail_slot and avail_slot.get('start')}")

    if not avail_slot:
        return summarize()

    slot_start = avail_slot["start"]
    body = {"doctor_id": chosen["id"], "service_type": "clinic", "slot_start": slot_start}
    r = req("POST", "/care/appointments", token=patient_tok, json=body)
    appt = None
    try: appt = r.json()
    except: pass
    ok = r.status_code in (200, 201) and appt and appt.get("status") == "CONFIRMED"
    add("6a. POST create appt → 201 CONFIRMED",
        ok, f"status_code={r.status_code} appt.status={appt and appt.get('status')} price={appt and appt.get('price')}")
    if appt:
        sh = appt.get("state_history") or []
        add("6a.2 state_history ≥ 2 (PENDING+CONFIRMED)", len(sh) >= 2, f"len={len(sh)} states={[x.get('state') for x in sh]}")
        add("6a.3 price > 0", (appt.get("price") or 0) > 0, f"price={appt.get('price')}")

    # double-book → 409
    r2 = req("POST", "/care/appointments", token=patient_tok, json=body)
    body2 = {}
    try: body2 = r2.json()
    except: pass
    add("6b. duplicate slot → 409 slot_already_booked",
        r2.status_code == 409 and "slot_already_booked" in json.dumps(body2),
        f"status={r2.status_code} body={str(body2)[:200]}")

    # home without visit_location → 400
    # find a home-capable doctor & slot
    r = req("GET", "/care/doctors?service_type=home&limit=10")
    home_docs = r.json().get("items", []) if r.status_code == 200 else []
    home_doc = next((d for d in home_docs if d.get("price_home") and d.get("next_available_at")), None)
    if home_doc:
        r = req("POST", "/care/appointments", token=patient_tok,
                json={"doctor_id": home_doc["id"], "service_type": "home", "slot_start": home_doc["next_available_at"]})
        b = {}
        try: b = r.json()
        except: pass
        add("6c. home w/o visit_location → 400",
            r.status_code == 400 and "visit_location" in json.dumps(b),
            f"status={r.status_code} body={str(b)[:200]}")

    # service_type doctor doesn't support — e.g. أسنان booked as home
    asnan_doc = None
    for d in clinic_docs:
        if d.get("specialty") == "أسنان" and "home" not in (d.get("consultation_modes") or []):
            asnan_doc = d
            break
    # fallback: any clinic-only doctor (no home)
    if not asnan_doc:
        for d in clinic_docs:
            if "home" not in (d.get("consultation_modes") or []):
                asnan_doc = d
                break
    if asnan_doc:
        future_slot = (datetime.now(timezone.utc) + timedelta(days=2)).replace(hour=10, minute=0, second=0, microsecond=0).isoformat().replace("+00:00","Z")
        r = req("POST", "/care/appointments", token=patient_tok,
                json={"doctor_id": asnan_doc["id"], "service_type": "home", "slot_start": future_slot,
                      "visit_location": {"lat": 24.7, "lng": 46.7, "address": "Riyadh"}})
        b = {}
        try: b = r.json()
        except: pass
        add("6d. unsupported service_type → 400",
            r.status_code == 400 and "does not support" in json.dumps(b),
            f"status={r.status_code} body={str(b)[:200]} doctor.modes={asnan_doc.get('consultation_modes')}")

    # past slot
    past_iso = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat().replace("+00:00","Z")
    r = req("POST", "/care/appointments", token=patient_tok,
            json={"doctor_id": chosen["id"], "service_type": "clinic", "slot_start": past_iso})
    b = {}
    try: b = r.json()
    except: pass
    add("6e. past slot_start → 400",
        r.status_code == 400 and "future" in json.dumps(b),
        f"status={r.status_code} body={str(b)[:200]}")

    # list mine
    r = req("GET", "/care/appointments", token=patient_tok)
    arr = r.json() if r.status_code == 200 else []
    ok_list = r.status_code == 200 and isinstance(arr, list) and appt and any(a.get("id") == appt.get("id") for a in arr)
    add("6f. GET /care/appointments contains new appt", ok_list, f"len={len(arr) if isinstance(arr,list) else 'n/a'}")

    # get one
    if appt:
        r = req("GET", f"/care/appointments/{appt['id']}", token=patient_tok)
        add("6g. GET /care/appointments/:id", r.status_code == 200 and r.json().get("id") == appt["id"],
            f"status={r.status_code}")

    # We'll create a FRESH booking to test reschedule, before cancelling.
    fresh_appt = None
    if home_doc:
        # use the home_doc's next_available_at (clinic mode) for reschedule test? No — use a different doctor to keep fresh appt simple.
        pass
    # pick another clinic-supporting doctor for fresh
    other_doc = None
    for d in clinic_docs:
        if d["id"] != chosen["id"] and d.get("next_available_at"):
            other_doc = d
            break
    fresh_id = None
    if other_doc:
        rb = req("POST", "/care/appointments", token=patient_tok,
                 json={"doctor_id": other_doc["id"], "service_type": "clinic",
                       "slot_start": other_doc["next_available_at"]})
        if rb.status_code in (200,201):
            fresh_appt = rb.json()
            fresh_id = fresh_appt.get("id")
            add("6h. fresh appt for reschedule created", bool(fresh_id), f"id={fresh_id}")
        else:
            add("6h. fresh appt for reschedule created", False, f"status={rb.status_code} body={rb.text[:200]}")

    # Cancel the FIRST appt
    if appt:
        r = req("PATCH", f"/care/appointments/{appt['id']}/cancel", token=patient_tok, json={"reason": "تجربة"})
        body = {}
        try: body = r.json()
        except: pass
        add("6i. PATCH cancel → CANCELLED",
            r.status_code == 200 and body.get("status") == "CANCELLED" and body.get("cancellation_reason") == "تجربة",
            f"status={r.status_code} appt.status={body.get('status')} reason={body.get('cancellation_reason')}")

        # cancel again → invalid transition 400
        r2 = req("PATCH", f"/care/appointments/{appt['id']}/cancel", token=patient_tok, json={"reason": "again"})
        add("6j. double-cancel → 400 invalid transition",
            r2.status_code == 400, f"status={r2.status_code} body={r2.text[:200]}")

    # Reschedule fresh appt
    if fresh_id:
        # use next available from a different day
        next_avail = None
        for delta in (2, 3, 4, 5):
            d_str = (datetime.now(timezone.utc) + timedelta(days=delta)).date().isoformat()
            r = req("GET", f"/care/doctors/{other_doc['id']}/slots?date={d_str}&service_type=clinic")
            j = r.json() if r.status_code == 200 else {}
            for s in (j.get("slots") or []):
                if s.get("available"):
                    next_avail = s["start"]
                    break
            if next_avail: break
        if next_avail:
            r = req("PATCH", f"/care/appointments/{fresh_id}/reschedule", token=patient_tok,
                    json={"slot_start": next_avail})
            body = {}
            try: body = r.json()
            except: pass
            ok = r.status_code == 200 and body.get("status") == "CONFIRMED" and body.get("rescheduled_from_id") == fresh_id
            add("6k. reschedule returns NEW CONFIRMED appt w/ rescheduled_from_id",
                ok, f"status={r.status_code} new.status={body.get('status')} from_id={body.get('rescheduled_from_id')}")

            # original should be RESCHEDULED now
            r = req("GET", f"/care/appointments/{fresh_id}", token=patient_tok)
            orig = r.json() if r.status_code == 200 else {}
            add("6l. original becomes RESCHEDULED", orig.get("status") == "RESCHEDULED", f"orig.status={orig.get('status')}")
        else:
            add("6k. could not find next slot for reschedule", False, "skipped")

    # ---------- 7. PERMISSIONS ----------
    print("\n----- PERMISSIONS -----")
    r = req("POST", "/care/appointments", json=body)  # no token
    add("7a. POST without auth → 401", r.status_code == 401, f"status={r.status_code}")

    # cross-user access — admin creates appt as patient? Use existing fresh_id, accessed by doctor of OTHER specialty
    # We'll login as admin (always allowed) — skip and use doctor login if available
    if appt and doctor_tok:
        # doctor +966544000005 = د. سامي العتيبي (different from chosen)
        r = req("GET", f"/care/appointments/{appt['id']}", token=doctor_tok)
        add("7b. other doctor accesses patient's appt → 403/404",
            r.status_code in (403, 404), f"status={r.status_code}")

    # ---------- 8. REGRESSION ----------
    print("\n----- REGRESSION -----")
    # already tested login
    r = req("GET", "/i18n?lang=ar")
    keys = r.json() if r.status_code == 200 else {}
    n_keys = len(keys) if isinstance(keys, dict) else 0
    care_keys = [k for k in (keys.keys() if isinstance(keys, dict) else []) if k.startswith("care.")]
    add("8a. /i18n?lang=ar ≥200 keys",
        n_keys >= 200, f"keys={n_keys} care_prefix={len(care_keys)}")

    r = req("GET", "/orders/mine", token=patient_tok)
    add("8b. /orders/mine still works", r.status_code == 200, f"status={r.status_code}")

    return summarize()


def summarize():
    total = len(results)
    passed = sum(1 for _,ok,_ in results if ok)
    print("\n" + "=" * 80)
    print(f"SUMMARY: {passed}/{total} passed")
    print("=" * 80)
    fails = [(n,d) for n,ok,d in results if not ok]
    if fails:
        print("\nFAILED:")
        for n, d in fails:
            print(f"  ❌ {n}  | {d}")
    return passed == total

if __name__ == "__main__":
    ok = main()
    sys.exit(0 if ok else 1)
