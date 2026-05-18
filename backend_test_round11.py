"""Round 11 verification tests:
1. NEW: Unified Timeline endpoints
2. FIXED: Medical Profile item endpoints (allergies/surgeries/chronic-diseases/long-term-medications)
"""
import requests
import json

BASE = "http://localhost:8001/api"
PHONE = "+966509999999"
PASSWORD = "Test@123"

results = []

def log(name, ok, detail=""):
    mark = "PASS" if ok else "FAIL"
    print(f"[{mark}] {name}: {detail}")
    results.append((name, ok, detail))

def login():
    r = requests.post(f"{BASE}/v2/auth/login", json={"phone": PHONE, "password": PASSWORD}, timeout=15)
    r.raise_for_status()
    return r.json()["token"]

token = login()
H = {"Authorization": f"Bearer {token}"}

# === Timeline tests ===
def test_timeline():
    r = requests.get(f"{BASE}/v2/timeline", headers=H, timeout=20)
    ok = r.status_code == 200
    log("GET /v2/timeline → 200", ok, f"status={r.status_code}")
    if not ok:
        print("  body:", r.text[:500])
        return
    body = r.json()
    has_shape = isinstance(body, dict) and "events" in body and "total" in body
    log("Timeline returns {events:[], total:N}", has_shape,
        f"keys={list(body.keys())} total={body.get('total')} events_len={len(body.get('events', []))}")

    events = body.get("events", [])
    if events:
        ev = events[0]
        required = {"kind", "id", "title", "status_raw", "unified_status", "at", "color", "icon", "links"}
        missing = required - set(ev.keys())
        log("Event has required fields", not missing,
            f"missing={missing if missing else 'none'}; sample_kind={ev.get('kind')}")
    else:
        log("Event has required fields", True, "no events yet — shape check skipped")

def test_timeline_filter():
    r = requests.get(f"{BASE}/v2/timeline", headers=H,
                     params={"kinds": "order,rx,lab", "limit": 20}, timeout=20)
    ok = r.status_code == 200
    log("GET /v2/timeline?kinds=order,rx,lab&limit=20 → 200", ok, f"status={r.status_code}")
    if ok:
        body = r.json()
        events = body.get("events", [])
        allowed = {"order", "rx", "lab"}
        bad = [e for e in events if e.get("kind") not in allowed]
        log("Kinds filter respected", len(bad) == 0,
            f"event_count={len(events)} bad_kinds={[e.get('kind') for e in bad[:3]]}")
        log("Limit respected (<=20)", len(events) <= 20, f"got {len(events)}")

def test_timeline_summary():
    r = requests.get(f"{BASE}/v2/timeline/summary", headers=H, timeout=15)
    ok = r.status_code == 200
    log("GET /v2/timeline/summary → 200", ok, f"status={r.status_code}")
    if ok:
        body = r.json()
        expected_keys = {"orders", "rx", "labs"}
        present = expected_keys.intersection(set(body.keys()))
        log("Summary has expected counts (orders, rx, labs)", len(present) == len(expected_keys),
            f"keys={list(body.keys())}")

# === Medical Profile tests ===
def test_medical_profile_items():
    created_ids = {}

    # Allergies
    r = requests.post(f"{BASE}/v2/medical-profile/allergies", headers=H,
                      json={"name_ar": "بنسلين", "severity": "high", "reaction": "طفح جلدي"}, timeout=15)
    ok = r.status_code in (200, 201)
    log("POST /v2/medical-profile/allergies → 200/201", ok, f"status={r.status_code}")
    if not ok:
        print("  body:", r.text[:500])
    else:
        body = r.json()
        items = body.get("allergies", [])
        if items:
            created_ids["allergies"] = items[-1].get("id")

    # Surgeries
    r = requests.post(f"{BASE}/v2/medical-profile/surgeries", headers=H,
                      json={"name_ar": "استئصال الزائدة", "year": 2020}, timeout=15)
    ok = r.status_code in (200, 201)
    log("POST /v2/medical-profile/surgeries → 200/201", ok, f"status={r.status_code}")
    if ok:
        items = r.json().get("surgeries", [])
        if items:
            created_ids["surgeries"] = items[-1].get("id")
    else:
        print("  body:", r.text[:500])

    # Chronic Diseases
    r = requests.post(f"{BASE}/v2/medical-profile/chronic-diseases", headers=H,
                      json={"name_ar": "ضغط الدم", "since": "2022"}, timeout=15)
    ok = r.status_code in (200, 201)
    log("POST /v2/medical-profile/chronic-diseases → 200/201", ok, f"status={r.status_code}")
    if ok:
        items = r.json().get("chronic_diseases", [])
        if items:
            created_ids["chronic_diseases"] = items[-1].get("id")
    else:
        print("  body:", r.text[:500])

    # Long-term Medications
    r = requests.post(f"{BASE}/v2/medical-profile/long-term-medications", headers=H,
                      json={"name_ar": "ميتفورمين", "dose": "500mg"}, timeout=15)
    ok = r.status_code in (200, 201)
    log("POST /v2/medical-profile/long-term-medications → 200/201", ok, f"status={r.status_code}")
    if ok:
        items = r.json().get("long_term_medications", [])
        if items:
            created_ids["long_term_medications"] = items[-1].get("id")
    else:
        print("  body:", r.text[:500])

    # GET and verify items appear
    r = requests.get(f"{BASE}/v2/medical-profile", headers=H, timeout=15)
    ok = r.status_code == 200
    log("GET /v2/medical-profile → 200", ok, f"status={r.status_code}")
    if ok:
        body = r.json()
        # Check that each created id is in the corresponding list
        checks = {
            "allergies": "بنسلين",
            "surgeries": "استئصال الزائدة",
            "chronic_diseases": "ضغط الدم",
            "long_term_medications": "ميتفورمين",
        }
        for list_name, expected_name in checks.items():
            items = body.get(list_name, [])
            found = any(item.get("name_ar") == expected_name for item in items)
            log(f"GET shows new {list_name} item", found,
                f"list_len={len(items)}; looking_for='{expected_name}'")

    # DELETE one item (allergies)
    if "allergies" in created_ids and created_ids["allergies"]:
        aid = created_ids["allergies"]
        r = requests.delete(f"{BASE}/v2/medical-profile/allergies/{aid}", headers=H, timeout=15)
        ok = r.status_code == 200
        log("DELETE /v2/medical-profile/allergies/:id → 200", ok, f"status={r.status_code}")
        if ok:
            # Verify removed
            r2 = requests.get(f"{BASE}/v2/medical-profile", headers=H, timeout=15)
            allergies = r2.json().get("allergies", [])
            still_there = any(a.get("id") == aid for a in allergies)
            log("Deleted allergy actually removed", not still_there,
                f"allergies_remaining={len(allergies)}")
    else:
        log("DELETE /v2/medical-profile/allergies/:id → 200", False,
            "no allergy id captured to delete")


print("=" * 70)
print("ROUND 11 — Timeline + Medical Profile verification")
print("=" * 70)
print("\n--- Unified Timeline ---")
test_timeline()
test_timeline_filter()
test_timeline_summary()

print("\n--- Medical Profile items (previously 500) ---")
test_medical_profile_items()

print("\n" + "=" * 70)
passed = sum(1 for _, ok, _ in results if ok)
total = len(results)
print(f"RESULT: {passed}/{total} passed")
print("=" * 70)
for name, ok, detail in results:
    if not ok:
        print(f"  FAILED: {name} — {detail}")
