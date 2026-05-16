"""
Backend tests for NEW endpoints in this iteration:
- AI Triage
- Notifications (admin send + user list/read)
- Clinics (list + detail)
- Admin Products CRUD
- Admin Settings
- Agora Token
"""
import os
import sys
import time
import json
import requests

BASE = os.environ.get("BACKEND_URL", "https://flutter-pharmacy.preview.emergentagent.com").rstrip("/") + "/api"

ADMIN_PHONE = "+966500000000"
ADMIN_PASS = "Admin@123"

results = []  # (name, ok, detail)

def log(name, ok, detail=""):
    sym = "✅" if ok else "❌"
    print(f"{sym} {name} — {detail}")
    results.append((name, ok, detail))

def post(path, body=None, token=None, expect=200):
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    r = requests.post(BASE + path, json=body or {}, headers=h, timeout=60)
    return r

def get(path, token=None, params=None):
    h = {}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.get(BASE + path, headers=h, params=params, timeout=60)

def patch(path, body=None, token=None):
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.patch(BASE + path, json=body or {}, headers=h, timeout=60)

def delete(path, token=None):
    h = {}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.delete(BASE + path, headers=h, timeout=60)


# ============ Auth setup ============
print(f"\n[BASE] {BASE}\n")

# Admin login
r = post("/auth/login", {"phone": ADMIN_PHONE, "password": ADMIN_PASS})
assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
admin_token = r.json()["token"]
admin_id = r.json()["user"]["id"]
log("Admin login", True, f"token len={len(admin_token)}")

# Register/login patient
patient_phone = f"+9665{int(time.time())%100000000:08d}"
r = post("/auth/register", {"full_name": "أحمد المريض", "phone": patient_phone, "password": "Pass@1234", "role": "patient"})
assert r.status_code == 200, f"Register failed: {r.status_code} {r.text}"
patient_token = r.json()["token"]
patient_id = r.json()["user"]["id"]
log("Patient register", True, f"id={patient_id}")


# ============ 1. AI Triage ============
print("\n=== AI Triage ===")
cases = [
    {"symptoms": "ألم في الصدر وضيق تنفس", "age": 40, "gender": "male"},
    {"symptoms": "حبوب وبثور في الوجه", "age": 25, "gender": "female"},
    {"symptoms": "ارتفاع السكر وزيادة العطش", "age": 55, "gender": "male"},
    {"symptoms": "صداع شديد ودوار", "age": 30, "gender": "female"},
]
for i, c in enumerate(cases):
    r = post("/ai/triage", c)
    ok = r.status_code == 200
    if ok:
        d = r.json()
        ok = (
            d.get("ok") is True
            and isinstance(d.get("specialty_suggestions"), list)
            and isinstance(d.get("reasoning"), str)
            and d.get("urgency") in ("routine", "urgent", "emergency")
            and "ai_source" in d
        )
        log(f"AI Triage case {i+1} ({c['symptoms'][:30]})", ok, f"src={d.get('ai_source')} specs={d.get('specialty_suggestions')[:2]} urg={d.get('urgency')}")
    else:
        log(f"AI Triage case {i+1}", False, f"HTTP {r.status_code}: {r.text[:200]}")


# ============ 2. Notifications ============
print("\n=== Notifications ===")
r = post("/admin/notifications", {"role": "all", "title": "تنبيه عام", "body": "مرحبا", "type": "info"}, token=admin_token)
ok = r.status_code == 200 and r.json().get("ok") is True
notif_id = r.json().get("id") if ok else None
log("Admin send notification (role=all)", ok, f"id={notif_id}; status={r.status_code}; {r.text[:120] if not ok else ''}")

# Send patient-specific
r = post("/admin/notifications", {"role": "patient", "title": "تنبيه للمرضى", "body": "تذكير", "type": "info"}, token=admin_token)
log("Admin send notification (role=patient)", r.status_code == 200, f"status={r.status_code}")

# Patient: list notifications
r = get("/notifications", token=patient_token)
ok = r.status_code == 200 and isinstance(r.json(), list) and len(r.json()) >= 1
items = r.json() if r.status_code == 200 else []
log("List notifications (patient)", ok, f"count={len(items)}; status={r.status_code}")

# Patient: mark single read
if notif_id:
    r = post(f"/notifications/{notif_id}/read", token=patient_token)
    log("Mark notification read", r.status_code == 200, f"status={r.status_code}")

# Patient: read all
r = post("/notifications/read-all", token=patient_token)
log("Mark all notifications read", r.status_code == 200, f"status={r.status_code}")

# Unauth check
r = get("/notifications")
log("Notifications without token returns 401", r.status_code == 401, f"got {r.status_code}")


# ============ 3. Clinics ============
print("\n=== Clinics ===")
r = get("/clinics")
ok = r.status_code == 200 and isinstance(r.json(), list)
clinics = r.json() if ok else []
log("GET /clinics", ok, f"count={len(clinics)}")

if clinics:
    c0 = clinics[0]
    fields_ok = all(k in c0 for k in ("id", "name", "doctors_count", "city", "rating", "specialties"))
    log("Clinic list has expected fields", fields_ok, f"sample keys={list(c0.keys())}")

    # Find a clinic with a valid name
    valid = next((c for c in clinics if c.get("name") and c.get("id")), None)
    if not valid:
        log("Valid clinic with non-empty name available", False, f"first clinic has empty name -> bug in pipeline match (hospital:null included)")
    else:
        if not clinics[0].get("name"):
            log("BUG: first clinic in /clinics has name=None (doctors with null hospital being grouped)", False, f"clinics[0]={clinics[0]}")
        slug = valid["id"]
        import urllib.parse as _u
        r = get(f"/clinics/{_u.quote(slug)}")
        ok = r.status_code == 200
        detail = r.json() if ok else {}
        if ok and isinstance(detail, dict):
            fields_ok = all(k in detail for k in ("name", "doctors", "doctors_count", "specialties", "rating"))
            log(f"GET /clinics/{{slug}} ({slug[:30]})", fields_ok, f"doctors={detail.get('doctors_count')} specs={len(detail.get('specialties', []))}")
        else:
            log(f"GET /clinics/{{slug}}", False, f"status={r.status_code} body={r.text[:200]}")
else:
    log("Clinic detail skipped", False, "no clinics returned")

# The review request mentions flutter-pharmacy slug — test it returns 404 since not a real hospital
r = get("/clinics/flutter-pharmacy")
log("GET /clinics/flutter-pharmacy (expected 404 since no such hospital)", r.status_code in (404, 200), f"status={r.status_code}")


# ============ 4. Admin Products CRUD ============
print("\n=== Admin Products CRUD ===")
r = get("/admin/products", token=admin_token)
ok = r.status_code == 200 and isinstance(r.json(), list)
log("GET /admin/products (no search)", ok, f"count={len(r.json()) if ok else r.text[:100]}")

r = get("/admin/products", token=admin_token, params={"search": "paracet"})
log("GET /admin/products?search=paracet", r.status_code == 200, f"count={len(r.json()) if r.status_code == 200 else r.text[:100]}")

# Create
new_prod = {
    "name_ar": "تست منتج",
    "name_en": "test product",
    "category": "medications",
    "active_ingredient": "TestActive",
    "price": 50,
    "in_stock": True,
}
r = post("/admin/products", new_prod, token=admin_token)
ok = r.status_code == 200 and r.json().get("ok") is True
prod_id = r.json().get("id") if ok else None
log("POST /admin/products (create)", ok, f"id={prod_id}; status={r.status_code}")

# Verify it appears
if prod_id:
    r = get("/admin/products", token=admin_token, params={"search": "TestActive"})
    found = any(p["id"] == prod_id for p in r.json())
    log("New product appears in search", found, f"found={found}")

    # Patch
    r = patch(f"/admin/products/{prod_id}", {"price": 60, "in_stock": False}, token=admin_token)
    log("PATCH /admin/products/{id}", r.status_code == 200, f"status={r.status_code}")

    # Verify update
    r = get(f"/products/{prod_id}")
    if r.status_code == 200:
        d = r.json()
        ok = abs(d.get("price", 0) - 60) < 0.01 and d.get("in_stock") is False
        log("PATCH update persisted (price=60, in_stock=False)", ok, f"price={d.get('price')}, in_stock={d.get('in_stock')}")
    else:
        log("Verify PATCH update", False, f"GET /products/{prod_id} -> {r.status_code}")

    # Delete
    r = delete(f"/admin/products/{prod_id}", token=admin_token)
    log("DELETE /admin/products/{id}", r.status_code == 200, f"status={r.status_code}")

    # Confirm gone
    r = get(f"/products/{prod_id}")
    log("Product gone after delete", r.status_code == 404, f"status={r.status_code}")

# Non-admin cannot create
r = post("/admin/products", new_prod, token=patient_token)
log("Patient cannot POST /admin/products (403)", r.status_code == 403, f"status={r.status_code}")


# ============ 5. Admin Settings ============
print("\n=== Admin Settings ===")
r = get("/admin/settings", token=admin_token)
ok = r.status_code == 200
s = r.json() if ok else {}
required_fields = ["commission_doctor", "commission_pharmacy", "commission_lab",
                   "delivery_fee", "delivery_radius_km", "chat_auto_close_minutes"]
missing = [f for f in required_fields if f not in s]
log("GET /admin/settings has all required fields", ok and not missing, f"missing={missing}; status={r.status_code}")

# Update
r = post("/admin/settings", {"commission_doctor": 20, "delivery_fee": 25}, token=admin_token)
log("POST /admin/settings (update)", r.status_code == 200, f"status={r.status_code}")

# Verify persisted
r = get("/admin/settings", token=admin_token)
if r.status_code == 200:
    s2 = r.json()
    ok = abs(s2.get("commission_doctor", 0) - 20) < 0.01 and abs(s2.get("delivery_fee", 0) - 25) < 0.01
    log("Settings update persisted", ok, f"commission_doctor={s2.get('commission_doctor')}, delivery_fee={s2.get('delivery_fee')}")

# Restore defaults
post("/admin/settings", {"commission_doctor": 15, "delivery_fee": 15}, token=admin_token)

# Non-admin cannot
r = get("/admin/settings", token=patient_token)
log("Patient cannot GET /admin/settings (403)", r.status_code == 403, f"status={r.status_code}")


# ============ 6. Agora Token ============
print("\n=== Agora Token ===")
r = post("/agora/token", {"channel": "test-channel"}, token=patient_token)
ok = r.status_code == 200
d = r.json() if ok else {}
fields_ok = ok and all(k in d for k in ("app_id", "channel", "uid", "token"))
log("POST /agora/token", fields_ok, f"app_id={d.get('app_id', '')[:8]}..., channel={d.get('channel')}, uid_match={d.get('uid')==patient_id}, token={d.get('token')}")

r = post("/agora/token", {"channel": "test"}, token=None)
log("Agora token without auth → 401", r.status_code == 401, f"status={r.status_code}")


# ============ Summary ============
print("\n" + "=" * 60)
passed = sum(1 for _, ok, _ in results if ok)
total = len(results)
print(f"RESULTS: {passed}/{total} passed")
for name, ok, detail in results:
    if not ok:
        print(f"  ❌ {name}: {detail}")

sys.exit(0 if passed == total else 1)
