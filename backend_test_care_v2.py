#!/usr/bin/env python3
"""
Care Module v2 enhancements regression test
Tests: specialties, insurance, degrees, facilities, enhanced doctor filters,
       facility detail, search incl facilities, doctor.facility join, regression.
"""
import os
import sys
import json
import math
import time
import datetime as dt
from urllib.parse import quote

import requests

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"
PATIENT_PHONE = "+966509999999"
PATIENT_PASSWORD = "Test@123"

PASS = []
FAIL = []


def check(cond, label, detail=""):
    if cond:
        PASS.append(label)
        print(f"  ✅ {label}")
    else:
        FAIL.append((label, detail))
        print(f"  ❌ {label} — {detail}")


def section(title):
    print(f"\n=== {title} ===")


def main():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})

    # ---------- 1. SPECIALTIES ----------
    section("1. Specialties master registry")
    r = s.get(f"{BASE}/care/specialties", timeout=30)
    check(r.status_code == 200, "GET /care/specialties → 200", f"status={r.status_code}")
    specs = r.json() if r.ok else []
    check(isinstance(specs, list), "specialties is list")
    check(len(specs) == 42, f"specialties length == 42 (got {len(specs)})")
    if specs:
        first = specs[0]
        for f in ("slug", "specialty", "name_ar", "name_en", "count"):
            check(f in first, f"specialty has field '{f}'", f"item={first}")
        slugs = {x.get("slug") for x in specs}
        for required in ("cardiology", "pediatrics"):
            check(required in slugs, f"specialty slug '{required}' present")
        # verify count matches doctor specialty
        ar_to_count = {x["specialty"]: x["count"] for x in specs}
        rd = s.get(f"{BASE}/care/doctors?limit=200", timeout=30)
        if rd.ok:
            docs = rd.json()
            if isinstance(docs, dict) and "items" in docs:
                docs = docs["items"]
            from collections import Counter
            doc_specs = Counter(d.get("specialty") for d in docs)
            # check at least one specialty's count matches
            mismatches = []
            matches = 0
            for spec_ar, n in doc_specs.items():
                if spec_ar in ar_to_count and ar_to_count[spec_ar] == n:
                    matches += 1
                elif spec_ar in ar_to_count:
                    mismatches.append(f"{spec_ar}: registry={ar_to_count[spec_ar]} vs doctors={n}")
            check(matches > 0, f"At least one specialty count matches seeded doctors (matches={matches})",
                  f"mismatches: {mismatches[:3]}")

    # ---------- 2. INSURANCE ----------
    section("2. Insurance companies")
    r = s.get(f"{BASE}/care/insurance", timeout=30)
    check(r.status_code == 200, "GET /care/insurance → 200", f"status={r.status_code}")
    ins = r.json() if r.ok else []
    check(isinstance(ins, list), "insurance is list")
    check(len(ins) == 24, f"insurance length == 24 (got {len(ins)})")
    if ins:
        # Items may be objects with slug/name or plain strings
        slugs = set()
        for item in ins:
            if isinstance(item, str):
                slugs.add(item)
            elif isinstance(item, dict):
                slugs.add(item.get("slug") or item.get("id") or item.get("name_en"))
        for required in ("bupa", "tawuniya", "medgulf", "walaa", "arabian_shield", "globemed"):
            check(required in slugs, f"insurance slug '{required}' present", f"got slugs sample: {list(slugs)[:8]}")

    # ---------- 3. DEGREES ----------
    section("3. Academic degrees")
    r = s.get(f"{BASE}/care/degrees", timeout=30)
    check(r.status_code == 200, "GET /care/degrees → 200")
    deg = r.json() if r.ok else []
    check(isinstance(deg, list), "degrees is list")
    check(len(deg) == 6, f"degrees length == 6 (got {len(deg)})")
    if deg:
        deg_slugs = set()
        for item in deg:
            if isinstance(item, str):
                deg_slugs.add(item)
            elif isinstance(item, dict):
                deg_slugs.add(item.get("slug") or item.get("id"))
        for required in ("professor", "consultant", "senior_specialist", "specialist", "resident", "general_practitioner"):
            check(required in deg_slugs, f"degree slug '{required}' present", f"got: {deg_slugs}")

    # ---------- 4. FACILITIES ----------
    section("4. Facilities listing & filters")
    r = s.get(f"{BASE}/care/facilities", timeout=30)
    check(r.status_code == 200, "GET /care/facilities → 200")
    facs = r.json() if r.ok else []
    check(isinstance(facs, list), "facilities is list")
    check(len(facs) >= 6, f"facilities ≥ 6 (got {len(facs)})")
    facility_ids_by_slug = {}
    kfshrc_id = None
    dallah_id = None
    if facs:
        first = facs[0]
        for f in ("id", "name_ar", "type", "city", "location", "accepts_insurance", "accepted_insurance", "rating"):
            check(f in first, f"facility has field '{f}'", f"item keys={list(first.keys())}")
        loc = first.get("location") or {}
        check("lat" in loc and "lng" in loc, "facility.location has lat,lng", f"location={loc}")

        # Find target facilities
        for f in facs:
            name = f.get("name_ar", "")
            if "فيصل" in name or "Faisal" in (f.get("name_en") or ""):
                kfshrc_id = f.get("id")
                facility_ids_by_slug["kfshrc"] = kfshrc_id
            if "دله" in name or "Dallah" in (f.get("name_en") or ""):
                dallah_id = f.get("id")

    # Filter: hospital
    r = s.get(f"{BASE}/care/facilities?type=hospital", timeout=30)
    check(r.status_code == 200, "GET /care/facilities?type=hospital → 200")
    hsp = r.json() if r.ok else []
    check(all(f.get("type") == "hospital" for f in hsp), "all returned facilities are hospitals",
          f"types={set(f.get('type') for f in hsp)}")
    check(len(hsp) == 4, f"facilities?type=hospital count == 4 (got {len(hsp)})")

    # Filter: specialty=cardiology
    r = s.get(f"{BASE}/care/facilities?specialty=cardiology", timeout=30)
    check(r.status_code == 200, "GET /care/facilities?specialty=cardiology → 200")
    cf = r.json() if r.ok else []
    check(len(cf) >= 1, f"facilities?specialty=cardiology ≥1 (got {len(cf)})")

    # Filter: q=دله
    q = quote("دله")
    r = s.get(f"{BASE}/care/facilities?q={q}", timeout=30)
    check(r.status_code == 200, "GET /care/facilities?q=دله → 200")
    qf = r.json() if r.ok else []
    found_dallah = any(("دله" in (f.get("name_ar") or "")) or ("Dallah" in (f.get("name_en") or "")) for f in qf)
    check(found_dallah, "facilities?q=دله returns Dallah", f"results={[f.get('name_ar') for f in qf]}")

    # ---------- 5. FACILITY DETAIL ----------
    section("5. Facility detail")
    if kfshrc_id:
        r = s.get(f"{BASE}/care/facilities/{kfshrc_id}", timeout=30)
        check(r.status_code == 200, f"GET /care/facilities/{kfshrc_id} → 200")
        fd = r.json() if r.ok else {}
        check(isinstance(fd.get("doctors"), list), "facility detail has doctors[] array",
              f"keys={list(fd.keys())}")
        if isinstance(fd.get("doctors"), list) and fd["doctors"]:
            doc0 = fd["doctors"][0]
            for f in ("id", "name_ar", "specialty", "academic_degree", "rating"):
                check(f in doc0, f"facility.doctors[0] has '{f}'", f"keys={list(doc0.keys())}")
    else:
        check(False, "could not find kfshrc id from facilities list")

    # ---------- 6. ENHANCED DOCTOR FILTERS ----------
    section("6. Enhanced doctor filters")
    r = s.get(f"{BASE}/care/doctors?limit=200", timeout=30)
    check(r.status_code == 200, "GET /care/doctors → 200")
    docs = r.json() if r.ok else []
    if isinstance(docs, dict) and "items" in docs:
        docs = docs["items"]
    check(15 <= len(docs) <= 17, f"doctors count 15-17 (got {len(docs)})")
    if docs:
        d0 = docs[0]
        for f in ("academic_degree", "facility_id", "location", "accepts_insurance", "accepted_insurance"):
            check(f in d0, f"doctor has new field '{f}'", f"keys={list(d0.keys())}")

    # degree=consultant
    r = s.get(f"{BASE}/care/doctors?degree=consultant&limit=200", timeout=30)
    cdocs = r.json() if r.ok else []
    if isinstance(cdocs, dict) and "items" in cdocs:
        cdocs = cdocs["items"]
    check(len(cdocs) == 5, f"degree=consultant count == 5 (got {len(cdocs)})")
    check(all(d.get("academic_degree") == "consultant" for d in cdocs),
          "all degree=consultant results have academic_degree=consultant",
          f"degrees={[d.get('academic_degree') for d in cdocs]}")

    # degree=professor
    r = s.get(f"{BASE}/care/doctors?degree=professor&limit=200", timeout=30)
    pdocs = r.json() if r.ok else []
    if isinstance(pdocs, dict) and "items" in pdocs:
        pdocs = pdocs["items"]
    check(len(pdocs) >= 4, f"degree=professor count ≥ 4 (got {len(pdocs)})")
    prof_names = {d.get("name_ar") for d in pdocs}
    for n in ("د. نورة السبيعي", "د. عبدالله الحربي", "د. ماجد الغامدي", "د. ناصر الدوسري"):
        check(n in prof_names, f"professor list contains '{n}'", f"names={prof_names}")

    # degree=specialist
    r = s.get(f"{BASE}/care/doctors?degree=specialist&limit=200", timeout=30)
    sdocs = r.json() if r.ok else []
    if isinstance(sdocs, dict) and "items" in sdocs:
        sdocs = sdocs["items"]
    check(len(sdocs) >= 1, f"degree=specialist returns specialists (got {len(sdocs)})")
    check(all(d.get("academic_degree") == "specialist" for d in sdocs),
          "all degree=specialist results have academic_degree=specialist")

    # accepts_insurance=true
    r = s.get(f"{BASE}/care/doctors?accepts_insurance=true&limit=200", timeout=30)
    idocs = r.json() if r.ok else []
    if isinstance(idocs, dict) and "items" in idocs:
        idocs = idocs["items"]
    check(len(idocs) > 10, f"accepts_insurance=true count > 10 (got {len(idocs)})")
    check(all(d.get("accepts_insurance") is True for d in idocs),
          "all results have accepts_insurance=true")

    # accepts_insurance=false
    r = s.get(f"{BASE}/care/doctors?accepts_insurance=false&limit=200", timeout=30)
    nidocs = r.json() if r.ok else []
    if isinstance(nidocs, dict) and "items" in nidocs:
        nidocs = nidocs["items"]
    check(len(nidocs) == 2, f"accepts_insurance=false count == 2 (got {len(nidocs)})")
    no_ins_names = {d.get("name_ar") for d in nidocs}
    for n in ("د. منى الفهد", "د. هند الرشيد"):
        check(n in no_ins_names, f"non-insurance list contains '{n}'", f"names={no_ins_names}")

    # insurance=bupa
    r = s.get(f"{BASE}/care/doctors?insurance=bupa&limit=200", timeout=30)
    bupa = r.json() if r.ok else []
    if isinstance(bupa, dict) and "items" in bupa:
        bupa = bupa["items"]
    check(len(bupa) >= 1, f"insurance=bupa returns doctors (got {len(bupa)})")
    check(all("bupa" in (d.get("accepted_insurance") or []) for d in bupa),
          "all insurance=bupa results have bupa in accepted_insurance",
          f"accepted_insurance={[d.get('accepted_insurance') for d in bupa[:3]]}")

    # insurance=tawuniya + accepts_insurance=true
    r = s.get(f"{BASE}/care/doctors?insurance=tawuniya&accepts_insurance=true&limit=200", timeout=30)
    tw = r.json() if r.ok else []
    if isinstance(tw, dict) and "items" in tw:
        tw = tw["items"]
    check(r.status_code == 200, "GET insurance=tawuniya&accepts_insurance=true → 200")
    check(all("tawuniya" in (d.get("accepted_insurance") or []) and d.get("accepts_insurance") is True for d in tw),
          "AND combination: all have tawuniya AND accepts_insurance=true",
          f"sample={[(d.get('name_ar'), d.get('accepts_insurance'), d.get('accepted_insurance')) for d in tw[:3]]}")

    # facility_id=kfshrc
    expected_kfshrc_names = {"د. سعد القحطاني", "د. ماجد الغامدي", "د. لمى الخالدي"}
    if kfshrc_id:
        r = s.get(f"{BASE}/care/doctors?facility_id={kfshrc_id}&limit=200", timeout=30)
        fdocs = r.json() if r.ok else []
        if isinstance(fdocs, dict) and "items" in fdocs:
            fdocs = fdocs["items"]
        got_names = {d.get("name_ar") for d in fdocs}
        for n in expected_kfshrc_names:
            check(n in got_names, f"facility_id=kfshrc includes '{n}'", f"got={got_names}")

    # sort=distance_asc
    r = s.get(f"{BASE}/care/doctors?lat=24.7136&lng=46.6753&sort=distance_asc&limit=5", timeout=30)
    asc_docs = r.json() if r.ok else []
    if isinstance(asc_docs, dict) and "items" in asc_docs:
        asc_docs = asc_docs["items"]
    check(r.status_code == 200 and len(asc_docs) > 0, f"sort=distance_asc returns results (got {len(asc_docs)})")

    def hav(lat1, lon1, lat2, lon2):
        R = 6371.0
        p1, p2 = math.radians(lat1), math.radians(lat2)
        dp = math.radians(lat2 - lat1)
        dl = math.radians(lon2 - lon1)
        a = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
        return 2*R*math.asin(math.sqrt(a))

    def dist(d):
        loc = d.get("location") or {}
        if loc.get("lat") is None or loc.get("lng") is None:
            return None
        return hav(24.7136, 46.6753, loc["lat"], loc["lng"])

    dists_asc = [dist(d) for d in asc_docs if dist(d) is not None]
    sorted_ok = all(dists_asc[i] <= dists_asc[i+1] + 0.01 for i in range(len(dists_asc)-1)) if len(dists_asc) > 1 else True
    check(sorted_ok, "sort=distance_asc results are nearest→farthest", f"distances={[round(x,1) for x in dists_asc]}")

    r = s.get(f"{BASE}/care/doctors?lat=24.7136&lng=46.6753&sort=distance_desc&limit=5", timeout=30)
    desc_docs = r.json() if r.ok else []
    if isinstance(desc_docs, dict) and "items" in desc_docs:
        desc_docs = desc_docs["items"]
    dists_desc = [dist(d) for d in desc_docs if dist(d) is not None]
    sorted_ok2 = all(dists_desc[i] >= dists_desc[i+1] - 0.01 for i in range(len(dists_desc)-1)) if len(dists_desc) > 1 else True
    check(sorted_ok2, "sort=distance_desc results are farthest→nearest", f"distances={[round(x,1) for x in dists_desc]}")

    # ---------- 7. SEARCH INCLUDES FACILITIES ----------
    section("7. Search includes facilities")
    r = s.get(f"{BASE}/care/search?q={q}", timeout=30)
    check(r.status_code == 200, "GET /care/search?q=دله → 200")
    sr = r.json() if r.ok else {}
    facs_in_search = sr.get("facilities") or []
    check(isinstance(facs_in_search, list), "search.facilities is list", f"keys={list(sr.keys())}")
    has_dallah = any(("دله" in (f.get("name_ar") or "")) or ("Dallah" in (f.get("name_en") or "")) for f in facs_in_search)
    check(has_dallah, "search?q=دله includes Dallah Hospital in facilities[]",
          f"facilities returned={[f.get('name_ar') for f in facs_in_search]}")

    # ---------- 8. DOCTOR DETAIL HAS FACILITY JOIN ----------
    section("8. Doctor detail facility join")
    # find a doctor with facility_id
    target_doc = None
    if docs:
        for d in docs:
            if d.get("facility_id"):
                target_doc = d
                break
    if target_doc:
        r = s.get(f"{BASE}/care/doctors/{target_doc['id']}", timeout=30)
        check(r.status_code == 200, f"GET /care/doctors/{target_doc['id']} → 200")
        dd = r.json() if r.ok else {}
        fac = dd.get("facility")
        check(fac is not None and isinstance(fac, dict),
              "doctor detail includes facility object",
              f"keys={list(dd.keys())}, facility={fac}")
        if isinstance(fac, dict):
            for f in ("id", "name_ar", "type"):
                # accept either name_ar or name
                if f == "name_ar":
                    check("name_ar" in fac or "name" in fac, f"facility has name_ar or name", f"facility keys={list(fac.keys())}")
                else:
                    check(f in fac, f"facility has '{f}'", f"facility keys={list(fac.keys())}")
    else:
        check(False, "could not locate a doctor with facility_id for join test")

    # ---------- 9. REGRESSION ----------
    section("9. Regression")
    r = s.post(f"{BASE}/auth/login", json={"phone": PATIENT_PHONE, "password": PATIENT_PASSWORD}, timeout=30)
    check(r.status_code in (200, 201), f"POST /auth/login (patient) → 200/201 (got {r.status_code})", r.text[:200])
    token = None
    if r.ok:
        body = r.json()
        token = body.get("token") or body.get("access_token")
    check(bool(token), "patient token obtained")

    auth_h = {"Authorization": f"Bearer {token}"} if token else {}

    # Find a doctor + slot to book
    if token and docs:
        # pick a doctor with consultation_modes containing 'clinic'
        cand = None
        for d in docs:
            modes = d.get("consultation_modes") or []
            if "clinic" in modes:
                cand = d
                break
        if cand:
            # Tomorrow date
            tomorrow = (dt.datetime.utcnow() + dt.timedelta(days=1)).strftime("%Y-%m-%d")
            sr = s.get(f"{BASE}/care/doctors/{cand['id']}/slots?date={tomorrow}&service_type=clinic", timeout=30)
            check(sr.status_code == 200, "GET /care/doctors/:id/slots → 200")
            slots_resp = sr.json() if sr.ok else {}
            slots = slots_resp.get("slots") if isinstance(slots_resp, dict) else slots_resp
            if not slots and isinstance(slots_resp, list):
                slots = slots_resp
            check(isinstance(slots, list) and len(slots) > 0,
                  f"slots returned (got {len(slots) if isinstance(slots,list) else 'n/a'})",
                  f"resp={str(slots_resp)[:200]}")

            # try unique slot
            if isinstance(slots, list) and slots:
                # iterate over slots, find one available
                booked = False
                for slot in slots:
                    if not slot.get("available", True):
                        continue
                    payload = {
                        "doctor_id": cand["id"],
                        "service_type": "clinic",
                        "slot_start": slot.get("start"),
                        "slot_end": slot.get("end"),
                        "symptoms": "Test",
                    }
                    cr = s.post(f"{BASE}/care/appointments", json=payload, headers=auth_h, timeout=30)
                    if cr.status_code in (200, 201):
                        booked = True
                        break
                    elif cr.status_code == 409:
                        continue
                    else:
                        check(False, f"POST /care/appointments returned {cr.status_code}", cr.text[:200])
                        break
                check(booked, "POST /care/appointments created successfully")

    # i18n
    r = s.get(f"{BASE}/i18n?lang=ar", timeout=30)
    check(r.status_code == 200, "GET /i18n?lang=ar → 200")
    i18n = r.json() if r.ok else {}
    if isinstance(i18n, dict) and "keys" in i18n:
        keys = i18n["keys"]
    elif isinstance(i18n, dict):
        keys = i18n
    else:
        keys = {}
    n = len(keys) if isinstance(keys, dict) else 0
    check(n >= 200, f"i18n keys ≥ 200 (got {n})")
    if isinstance(keys, dict):
        has_degree = any(k.startswith("degree.") for k in keys.keys())
        has_ins = any(k.startswith("ins.") for k in keys.keys())
        has_facility = any(k.startswith("facility.") for k in keys.keys())
        check(has_degree, "i18n has degree.* keys")
        check(has_ins, "i18n has ins.* keys")
        check(has_facility, "i18n has facility.* keys")

    # ---------- SUMMARY ----------
    print("\n" + "=" * 60)
    print(f"PASSED: {len(PASS)}")
    print(f"FAILED: {len(FAIL)}")
    if FAIL:
        print("\nFAILURES:")
        for label, detail in FAIL:
            print(f"  ❌ {label}\n     {detail}")
    print("=" * 60)
    return 0 if not FAIL else 1


if __name__ == "__main__":
    sys.exit(main())
