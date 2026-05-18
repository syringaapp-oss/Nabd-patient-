#!/usr/bin/env python3
"""
Phase 1C BACKEND RETEST — Focus Area 1 (Security on AdminMatchingController)
                         + Focus Area 2 (Enhanced Seed endpoint)
"""
import json
import os
import sys
import requests

BASE = os.environ.get("BASE_URL", "https://flutter-pharmacy.preview.emergentagent.com/api/v2")

ADMIN_PHONE = "+966500000000"
ADMIN_PASS = "Admin@123"
PROVIDER_EMAIL = "approved-provider+1779093159@test.com"
PROVIDER_PASS = "Pharm@123456"

PASS = []
FAIL = []

def log(ok, name, detail=""):
    (PASS if ok else FAIL).append((name, detail))
    pre = "✅" if ok else "❌"
    print(f"{pre} {name}  {detail}")

def jget(url, token=None, **kw):
    h = {"Authorization": f"Bearer {token}"} if token else {}
    return requests.get(url, headers=h, timeout=30, **kw)

def jpost(url, body=None, token=None):
    h = {"Authorization": f"Bearer {token}"} if token else {}
    return requests.post(url, json=body or {}, headers=h, timeout=30)

# ---------- Login admin and provider ----------
print("\n=== LOGIN ===")
r = jpost(f"{BASE}/auth/login", {"phone": ADMIN_PHONE, "password": ADMIN_PASS})
if r.status_code not in (200, 201):
    print(f"FATAL: Admin login failed {r.status_code}: {r.text[:300]}")
    sys.exit(1)
admin = r.json()
admin_token = admin.get("token") or admin.get("access_token")
print(f"Admin login OK role={admin.get('user',{}).get('role')}")

r = jpost(f"{BASE}/provider/auth/login", {"email": PROVIDER_EMAIL, "password": PROVIDER_PASS})
if r.status_code not in (200, 201):
    print(f"FATAL: Provider login failed {r.status_code}: {r.text[:300]}")
    sys.exit(1)
provider = r.json()
provider_token = provider.get("token") or provider.get("access_token")
provider_user = provider.get("user") or provider.get("provider") or {}
print(f"Provider login OK role={provider_user.get('role')}")

# =====================================================================
# FOCUS AREA 1: SECURITY - AdminMatchingController must be admin-only
# =====================================================================
print("\n=== FOCUS AREA 1: SECURITY (AdminMatchingController) ===")

# Endpoint list to test
SECURITY_ENDPOINTS = [
    ("POST",  "/admin/matching/preview",           {"type": "pharmacy"}),
    ("GET",   "/admin/matching/preview/anyid",     None),
    ("POST",  "/admin/matching/dispatch/anyid",    {}),
    ("GET",   "/admin/matching/attempts/anyid",    None),
    ("POST",  "/admin/matching/expire-stale",      {}),
    ("POST",  "/admin/matching/seed-unassigned",   {"type": "pharmacy", "patient": {"name": "x"}}),
    ("POST",  "/admin/matching/assign/anyrid/anypid", {}),
]

# --- 1A: PROVIDER token → must get 403 ---
print("\n--- 1A: Provider hitting admin endpoints (expect 403) ---")
for method, path, body in SECURITY_ENDPOINTS:
    url = f"{BASE}{path}"
    if method == "POST":
        r = jpost(url, body, token=provider_token)
    else:
        r = jget(url, token=provider_token)
    snippet = r.text[:120].replace("\n", " ")
    ok = r.status_code == 403
    log(ok, f"PROVIDER {method} {path}", f"got {r.status_code} | {snippet}")

# --- 1B: NO Authorization → must get 401 ---
print("\n--- 1B: No auth header (expect 401) ---")
for method, path, body in SECURITY_ENDPOINTS:
    url = f"{BASE}{path}"
    if method == "POST":
        r = requests.post(url, json=body or {}, timeout=30)
    else:
        r = requests.get(url, timeout=30)
    snippet = r.text[:120].replace("\n", " ")
    ok = r.status_code == 401
    log(ok, f"NO-AUTH {method} {path}", f"got {r.status_code} | {snippet}")

# --- 1C: ADMIN token → must work (200/201) ---
print("\n--- 1C: Admin happy path ---")
# 1) Seed unassigned to get a real request id
seed_body = {
    "type": "pharmacy",
    "patient": {"name": "Admin Test", "phone": "+966500000099"},
    "payload": {"items": [{"name": "Panadol Extra 500mg", "sku": "PAN-EXT-500", "qty": 1}]},
    "amount_total": 18,
    "patient_location": {"lat": 24.7136, "lng": 46.6753},
}
r = jpost(f"{BASE}/admin/matching/seed-unassigned", seed_body, token=admin_token)
ok = r.status_code in (200, 201)
log(ok, "ADMIN POST /admin/matching/seed-unassigned", f"got {r.status_code} | {r.text[:200]}")
seeded_request_id = None
if ok:
    try:
        j = r.json()
        # createAndDispatch typically returns { request, attempts/dispatch }
        if isinstance(j, dict):
            req = j.get("request") or j.get("provider_request") or j
            seeded_request_id = req.get("id") or req.get("_id") or j.get("request_id")
            if not seeded_request_id and isinstance(j.get("request"), dict):
                seeded_request_id = j["request"].get("id")
        print(f"   seeded_request_id = {seeded_request_id}")
    except Exception as e:
        print(f"   parse failed: {e}")

# 2) Admin POST /admin/matching/preview ad-hoc
r = jpost(f"{BASE}/admin/matching/preview", {"type": "pharmacy",
                                              "patient_location": {"lat": 24.7136, "lng": 46.6753},
                                              "payload": {"items": [{"sku": "PAN-EXT-500", "qty": 1}]}},
          token=admin_token)
log(r.status_code in (200, 201), "ADMIN POST /admin/matching/preview (ad-hoc)",
    f"got {r.status_code} | {r.text[:200]}")

# 3) Admin GET attempts for the seeded request
if seeded_request_id:
    r = jget(f"{BASE}/admin/matching/attempts/{seeded_request_id}", token=admin_token)
    is_array = False
    try:
        is_array = isinstance(r.json(), list)
    except Exception:
        pass
    log(r.status_code == 200 and is_array,
        "ADMIN GET /admin/matching/attempts/{seeded_id}",
        f"got {r.status_code} | is_array={is_array} | {r.text[:200]}")
    # 4) Admin GET preview/:id
    r = jget(f"{BASE}/admin/matching/preview/{seeded_request_id}", token=admin_token)
    log(r.status_code == 200,
        "ADMIN GET /admin/matching/preview/{seeded_id}",
        f"got {r.status_code} | {r.text[:200]}")
else:
    print("   (skipping attempts/preview-by-id, no seeded id)")

# 5) Admin POST /admin/matching/expire-stale
r = jpost(f"{BASE}/admin/matching/expire-stale", {}, token=admin_token)
j_text = r.text[:300]
expire_ok = False
try:
    j = r.json()
    expire_ok = ("expired" in j and "rerouted" in j and "scanned" in j)
except Exception:
    pass
log(r.status_code in (200, 201) and expire_ok,
    "ADMIN POST /admin/matching/expire-stale",
    f"got {r.status_code} | has(expired,rerouted,scanned)={expire_ok} | {j_text}")

# =====================================================================
# FOCUS AREA 2: ENHANCED SEED ENDPOINT
# =====================================================================
print("\n=== FOCUS AREA 2: ENHANCED SEED ENDPOINT ===")

# Reset first to ensure clean slate
print("\n--- 2A: Initial reset ---")
r = jpost(f"{BASE}/provider/seed/reset", {}, token=provider_token)
log(r.status_code in (200, 201), "POST /provider/seed/reset (initial)",
    f"got {r.status_code} | {r.text[:200]}")

# --- Run seed ---
print("\n--- 2B: First seed call ---")
r = jpost(f"{BASE}/provider/seed", {}, token=provider_token)
ok = r.status_code in (200, 201)
seed_body_resp = {}
try:
    seed_body_resp = r.json()
except Exception:
    pass
log(ok, "POST /provider/seed (first)", f"got {r.status_code}")

# Validate seed response shape
caps = (seed_body_resp.get("capabilities") or {}) if isinstance(seed_body_resp, dict) else {}
expect_caps = {"pharmacy": 4, "lab": 3, "radiology": 3, "doctor_sessions": 3, "home_care": 2}
for k, v in expect_caps.items():
    log(caps.get(k) == v, f"seed.capabilities.{k} == {v}", f"got {caps.get(k)}")

for k, v in [("zones", 1), ("schedule_slots", 6), ("requests", 5), ("seeded", True)]:
    log(seed_body_resp.get(k) == v, f"seed.{k} == {v}", f"got {seed_body_resp.get(k)}")
log(bool(seed_body_resp.get("provider_account_id")), "seed.provider_account_id present", "")
log(bool(seed_body_resp.get("message")), "seed.message present", f"msg={seed_body_resp.get('message')!r}")

# --- Verify per-type GETs ---
print("\n--- 2C: Per-type capability GETs ---")

def check_list(path, expected_count, contains_field=None, contains_value=None):
    r = jget(f"{BASE}{path}", token=provider_token)
    try:
        items = r.json()
    except Exception:
        items = None
    n = len(items) if isinstance(items, list) else None
    has = True
    if contains_field is not None and isinstance(items, list):
        has = any(it.get(contains_field) == contains_value for it in items if isinstance(it, dict))
    ok = r.status_code == 200 and n == expected_count and has
    detail = f"got status={r.status_code} count={n}"
    if contains_field:
        detail += f" contains[{contains_field}={contains_value}]={has}"
    log(ok, f"GET {path}", detail)
    return items

check_list("/provider/capabilities/pharmacy", 4, "sku", "PAN-EXT-500")
check_list("/provider/capabilities/lab", 3, "code", "CBC")
check_list("/provider/capabilities/radiology", 3, "scan_type", "MRI")
check_list("/provider/capabilities/doctor-sessions", 3, "consultation_type", "video")
check_list("/provider/capabilities/home-care", 2, "service_type", "nursing_visit")

# Zones (>=1)
r = jget(f"{BASE}/provider/zones", token=provider_token)
zones = []
try:
    zones = r.json()
except Exception:
    pass
z_ok = isinstance(zones, list) and len(zones) >= 1 and any(
    z.get("name") == "منطقة الخدمة الرئيسية" and z.get("shape") == "circle" and z.get("radius_km") == 15
    for z in zones if isinstance(z, dict)
)
log(z_ok, "GET /provider/zones (>=1, named, circle, 15km)",
    f"got status={r.status_code} count={len(zones) if isinstance(zones,list) else 'n/a'}")

# Schedule slots (>=6, 08:00-22:00)
r = jget(f"{BASE}/provider/schedule-slots", token=provider_token)
slots = []
try:
    slots = r.json()
except Exception:
    pass
s_ok = isinstance(slots, list) and len(slots) >= 6 and all(
    (s.get("start_time") == "08:00" and s.get("end_time") == "22:00") for s in slots if isinstance(s, dict)
)
log(s_ok, "GET /provider/schedule-slots (>=6, 08:00-22:00)",
    f"got status={r.status_code} count={len(slots) if isinstance(slots,list) else 'n/a'}")

# Score
r = jget(f"{BASE}/provider/score", token=provider_token)
score = None
try:
    score = r.json()
except Exception:
    pass
score_ok = (r.status_code == 200 and isinstance(score, dict)
            and score.get("last_calculated_at") is not None
            and (score.get("total_requests") is None or score.get("total_requests") >= 0))
# total_requests >= 5 per spec
total_req = score.get("total_requests") if isinstance(score, dict) else None
log(score_ok, "GET /provider/score (snapshot has last_calculated_at)",
    f"got status={r.status_code} last_calculated_at={score.get('last_calculated_at') if isinstance(score, dict) else 'n/a'} total_requests={total_req}")
log(isinstance(total_req, (int, float)) and total_req >= 5, "score.total_requests >= 5",
    f"total_requests={total_req}")

# Availability
r = jget(f"{BASE}/provider/availability", token=provider_token)
avail = {}
try:
    avail = r.json()
except Exception:
    pass
log(avail.get("status") == "accepting_orders", "GET /provider/availability status=accepting_orders",
    f"got status={r.status_code} availability={avail.get('status')}")

# Profile geo
r = jget(f"{BASE}/provider/profile", token=provider_token)
prof = {}
try:
    prof = r.json()
except Exception:
    pass
# Profile may be nested under .profile or returned as flat object
p = prof.get("profile") if isinstance(prof, dict) and isinstance(prof.get("profile"), dict) else prof
geo = (p.get("geo") if isinstance(p, dict) else None) or {}
geo_ok = abs((geo.get("lat") or 0) - 24.7136) < 0.01 and abs((geo.get("lng") or 0) - 46.6753) < 0.01
log(geo_ok, "GET /provider/profile geo ≈ (24.7136, 46.6753)",
    f"got status={r.status_code} lat={geo.get('lat')} lng={geo.get('lng')}")

# --- 2D: IDEMPOTENCY ---
print("\n--- 2D: Idempotency: call seed again ---")
r2 = jpost(f"{BASE}/provider/seed", {}, token=provider_token)
seed2 = {}
try:
    seed2 = r2.json()
except Exception:
    pass
caps2 = seed2.get("capabilities") or {}
caps_idem = all(caps2.get(k) == v for k, v in expect_caps.items())
log(r2.status_code in (200, 201) and caps_idem,
    "Second /provider/seed - capabilities counts unchanged",
    f"got status={r2.status_code} caps={caps2}")

# After idempotent seed, recheck pharmacy still has 4
r = jget(f"{BASE}/provider/capabilities/pharmacy", token=provider_token)
try:
    items = r.json()
except Exception:
    items = []
log(isinstance(items, list) and len(items) == 4,
    "After 2nd seed: /provider/capabilities/pharmacy still has 4 items (no duplication)",
    f"count={len(items) if isinstance(items, list) else 'n/a'}")

msg2 = (seed2.get("message") or "").lower()
log("already" in msg2 or "exist" in msg2 or "seeded" in msg2,
    "Second seed message indicates already-seeded",
    f"message={seed2.get('message')!r}")

# --- 2E: RESET ---
print("\n--- 2E: Reset after seed ---")
r = jpost(f"{BASE}/provider/seed/reset", {}, token=provider_token)
log(r.status_code in (200, 201), "POST /provider/seed/reset (final)",
    f"got {r.status_code} | {r.text[:200]}")

# Verify pharmacy capabilities empty
r = jget(f"{BASE}/provider/capabilities/pharmacy", token=provider_token)
try:
    items = r.json()
except Exception:
    items = None
log(isinstance(items, list) and len(items) == 0,
    "After reset: /provider/capabilities/pharmacy == []",
    f"count={len(items) if isinstance(items, list) else 'n/a'}")

# Verify schedule slots (08:00) removed
r = jget(f"{BASE}/provider/schedule-slots", token=provider_token)
try:
    slots = r.json()
except Exception:
    slots = []
remaining_08 = [s for s in slots if isinstance(s, dict) and s.get("start_time") == "08:00"]
log(len(remaining_08) == 0,
    "After reset: no schedule slots with start_time=08:00",
    f"08:00 slots count={len(remaining_08)} total={len(slots) if isinstance(slots,list) else 'n/a'}")

# =====================================================================
# SUMMARY
# =====================================================================
print("\n\n=== SUMMARY ===")
print(f"PASS: {len(PASS)}")
print(f"FAIL: {len(FAIL)}")
if FAIL:
    print("\nFAILED:")
    for n, d in FAIL:
        print(f"  ❌ {n} :: {d}")

sys.exit(0 if not FAIL else 1)
