#!/usr/bin/env python3
"""
Round 10 Core Stabilization — focused backend verification.

Tests:
  1. PATCH /api/v2/support/settings accepts theme: light/dark/system
  2. POST /api/v2/home-care/bookings accepts address.district (new GPS shape)
  3. POST /api/v2/labs/bookings accepts address.district (new GPS shape)
"""
import requests
import json
from datetime import datetime, timezone, timedelta

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"
PATIENT_PHONE = "+966509999999"
PATIENT_PASS = "Test@123"

results = []

def log(name, ok, detail=""):
    icon = "✅" if ok else "❌"
    print(f"{icon} {name}")
    if detail:
        print(f"   {detail}")
    results.append((name, ok, detail))


def login():
    r = requests.post(f"{BASE}/auth/login", json={"phone": PATIENT_PHONE, "password": PATIENT_PASS}, timeout=30)
    if r.status_code not in (200, 201):
        raise RuntimeError(f"login failed: {r.status_code} {r.text[:300]}")
    body = r.json()
    token = body.get("token") or body.get("access_token")
    if not token:
        raise RuntimeError(f"no token in login: {body}")
    return token


def test_theme(token):
    headers = {"Authorization": f"Bearer {token}"}
    for theme in ["light", "dark", "system"]:
        r = requests.patch(f"{BASE}/support/settings", json={"theme": theme}, headers=headers, timeout=30)
        ok = r.status_code in (200, 201)
        detail = f"PATCH theme={theme} → HTTP {r.status_code}"
        if ok:
            body = r.json()
            persisted = body.get("theme") or (body.get("settings") or {}).get("theme")
            detail += f", returned theme={persisted}"
            if persisted != theme:
                ok = False
                detail += " (MISMATCH!)"
        else:
            detail += f", body={r.text[:300]}"
        log(f"PATCH /support/settings theme={theme}", ok, detail)

        # Verify via GET
        g = requests.get(f"{BASE}/support/settings", headers=headers, timeout=30)
        gok = g.status_code == 200
        gdetail = f"GET /support/settings → HTTP {g.status_code}"
        if gok:
            gb = g.json()
            gtheme = gb.get("theme") or (gb.get("settings") or {}).get("theme")
            gdetail += f", theme={gtheme}"
            if gtheme != theme:
                gok = False
                gdetail += f" (expected {theme})"
        log(f"GET /support/settings after theme={theme}", gok, gdetail)


def test_home_care_booking(token):
    headers = {"Authorization": f"Bearer {token}"}
    # Pick a service
    r = requests.get(f"{BASE}/home-care/services", timeout=30)
    if r.status_code != 200:
        log("GET /home-care/services", False, f"HTTP {r.status_code} {r.text[:200]}")
        return
    services = r.json()
    if not services:
        log("GET /home-care/services", False, "empty list")
        return
    service_id = services[0].get("id") or services[0].get("_id")
    log("GET /home-care/services (pick first)", True, f"service_id={service_id}, name={services[0].get('name_ar')}")

    scheduled_at = (datetime.now(timezone.utc) + timedelta(days=7)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    payload = {
        "service_id": service_id,
        "scheduled_at": scheduled_at,
        "address": {
            "address": "Riyadh, Saudi Arabia",
            "lat": 24.7136,
            "lng": 46.6753,
            "city": "Riyadh",
            "district": "Al Olaya",
        },
        "contact": {"name": "Test", "phone": PATIENT_PHONE},
        "sessions_count": 1,
        "notes": "test",
        "payment_method": "cash",
    }
    r = requests.post(f"{BASE}/home-care/bookings", json=payload, headers=headers, timeout=30)
    ok = r.status_code in (200, 201)
    detail = f"POST /home-care/bookings → HTTP {r.status_code}"
    if ok:
        body = r.json()
        bid = body.get("id") or body.get("_id")
        addr = body.get("address") or {}
        district = addr.get("district")
        detail += f", id={bid}, address.district={district}"
        if district != "Al Olaya":
            detail += " (district not persisted — but accepted)"
    else:
        detail += f", body={r.text[:400]}"
    log("POST /home-care/bookings with address.district", ok, detail)


def test_labs_booking(token):
    headers = {"Authorization": f"Bearer {token}"}
    r = requests.get(f"{BASE}/labs/services", timeout=30)
    if r.status_code != 200:
        log("GET /labs/services", False, f"HTTP {r.status_code} {r.text[:200]}")
        return
    services = r.json()
    if not services:
        log("GET /labs/services", False, "empty list")
        return
    service_id = services[0].get("id") or services[0].get("_id")
    log("GET /labs/services (pick first)", True, f"service_id={service_id}, name={services[0].get('name_ar')}")

    scheduled_at = (datetime.now(timezone.utc) + timedelta(days=7)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    payload = {
        "items": [{"service_id": service_id}],
        "scheduled_at": scheduled_at,
        "location_type": "home",
        "address": {
            "address": "Riyadh",
            "lat": 24.7136,
            "lng": 46.6753,
            "city": "Riyadh",
            "district": "Al Olaya",
        },
        "contact": {"name": "Test", "phone": PATIENT_PHONE},
        "payment_method": "cash",
    }
    r = requests.post(f"{BASE}/labs/bookings", json=payload, headers=headers, timeout=30)
    ok = r.status_code in (200, 201)
    detail = f"POST /labs/bookings → HTTP {r.status_code}"
    if ok:
        body = r.json()
        bid = body.get("id") or body.get("_id")
        addr = body.get("address") or {}
        district = addr.get("district")
        detail += f", id={bid}, address.district={district}"
        if district != "Al Olaya":
            detail += " (district not persisted — but accepted)"
    else:
        detail += f", body={r.text[:400]}"
    log("POST /labs/bookings with address.district", ok, detail)


def main():
    print("=" * 70)
    print("Round 10 Core Stabilization — Backend Verification")
    print("=" * 70)
    print(f"Base: {BASE}")
    print(f"Patient: {PATIENT_PHONE}")
    print()

    token = login()
    print(f"✅ Login OK\n")

    print("--- Test 1: Theme system value acceptance ---")
    test_theme(token)
    print()

    print("--- Test 2: Home Care booking with GPS+district ---")
    test_home_care_booking(token)
    print()

    print("--- Test 3: Labs booking with GPS+district ---")
    test_labs_booking(token)
    print()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print("=" * 70)
    print(f"RESULTS: {passed}/{total} passed")
    print("=" * 70)
    for name, ok, _ in results:
        print(f"{'✅' if ok else '❌'} {name}")


if __name__ == "__main__":
    main()
