"""
Nabd Healthcare Backend Tests
Tests against the public preview URL.
"""
import os
import sys
import time
import requests

BASE_URL = "https://flutter-pharmacy.preview.emergentagent.com/api"

ADMIN_PHONE = "+966500000000"
ADMIN_PASSWORD = "Admin@123"

results = []
def record(name, ok, info=""):
    results.append((name, ok, info))
    icon = "PASS" if ok else "FAIL"
    print(f"[{icon}] {name} :: {info}")

def safe_json(r):
    try:
        return r.json()
    except Exception:
        return r.text

def main():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})

    # ============================ AUTH ============================
    # Admin login
    r = s.post(f"{BASE_URL}/auth/login", json={"phone": ADMIN_PHONE, "password": ADMIN_PASSWORD}, timeout=30)
    if r.status_code != 200:
        record("Admin login", False, f"status={r.status_code} body={r.text}")
        print("Cannot proceed without admin token")
        return summary()
    admin_data = r.json()
    admin_token = admin_data.get("token")
    admin_id = admin_data.get("user", {}).get("id")
    record("Admin login", True, f"id={admin_id}")

    admin_h = {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}

    # Guest auth
    r = s.post(f"{BASE_URL}/auth/guest", json={"phone": "+966500099999"}, timeout=30)
    ok = r.status_code == 200 and "token" in r.json()
    record("POST /auth/guest", ok, f"status={r.status_code}")

    # Register a new test patient (unique phone each run)
    test_phone = f"+9665000{int(time.time()) % 1000000:06d}"
    r = s.post(f"{BASE_URL}/auth/register", json={
        "full_name": "أحمد الزهراني",
        "phone": test_phone,
        "password": "Test123",
        "role": "patient"
    }, timeout=30)
    if r.status_code != 200:
        record("POST /auth/register", False, f"status={r.status_code} body={r.text}")
        patient_token = None
        patient_id = None
    else:
        patient_data = r.json()
        patient_token = patient_data["token"]
        patient_id = patient_data["user"]["id"]
        record("POST /auth/register", True, f"id={patient_id} phone={test_phone}")
    patient_h = {"Authorization": f"Bearer {patient_token}", "Content-Type": "application/json"} if patient_token else None

    # ============================ ADMIN STATS / USERS / DOCTORS ============================
    r = s.get(f"{BASE_URL}/admin/stats", headers=admin_h, timeout=30)
    record("GET /admin/stats", r.status_code == 200 and "total_patients" in r.json(),
           f"status={r.status_code}")

    r = s.get(f"{BASE_URL}/admin/users", headers=admin_h, timeout=30)
    users_list_ok = r.status_code == 200 and isinstance(r.json(), list)
    record("GET /admin/users", users_list_ok, f"status={r.status_code} count={len(r.json()) if users_list_ok else '-'}")

    r = s.get(f"{BASE_URL}/admin/doctors", headers=admin_h, timeout=30)
    record("GET /admin/doctors", r.status_code == 200 and isinstance(r.json(), list),
           f"status={r.status_code} count={len(r.json()) if r.status_code==200 else '-'}")

    # ============================ REF ENDPOINTS ============================
    for path in ["/ref/lab-tests", "/ref/radiology", "/ref/insurance"]:
        r = s.get(f"{BASE_URL}{path}", timeout=30)
        ok = r.status_code == 200 and isinstance(r.json(), list) and len(r.json()) > 0
        record(f"GET {path}", ok, f"status={r.status_code} count={len(r.json()) if r.status_code==200 else '-'}")

    # ============================ PRODUCTS ============================
    r = s.get(f"{BASE_URL}/products?category=medications", timeout=30)
    meds_ok = r.status_code == 200 and isinstance(r.json(), list)
    record("GET /products?category=medications", meds_ok,
           f"status={r.status_code} count={len(r.json()) if meds_ok else '-'}")

    # Find a product with active_ingredient to test alternatives
    alt_test_product = None
    if meds_ok:
        for p in r.json():
            if p.get("active_ingredient"):
                alt_test_product = p
                break

    if alt_test_product:
        r = s.get(f"{BASE_URL}/products/{alt_test_product['id']}/alternatives", timeout=30)
        ok = r.status_code == 200 and isinstance(r.json(), list)
        # Verify all returned have same active_ingredient
        valid_alts = ok and all(p.get("active_ingredient") == alt_test_product["active_ingredient"] for p in r.json())
        record("GET /products/{id}/alternatives", ok and valid_alts,
               f"status={r.status_code} ai='{alt_test_product['active_ingredient']}' count={len(r.json()) if ok else '-'} all_match={valid_alts}")
    else:
        record("GET /products/{id}/alternatives", False, "No product with active_ingredient found to test")

    # ============================ HEALTH PASSPORT (patient) ============================
    if patient_h:
        r = s.post(f"{BASE_URL}/health-passport/update", headers=patient_h, json={
            "age": 30, "gender": "male", "blood_type": "O+",
            "allergies": ["البنسلين"],
            "chronic_diseases": ["السكري"]
        }, timeout=30)
        record("POST /health-passport/update", r.status_code == 200, f"status={r.status_code} body={safe_json(r)}")

        r = s.post(f"{BASE_URL}/health-passport/vitals", headers=patient_h, json={
            "blood_pressure_sys": 120,
            "blood_pressure_dia": 80,
            "sugar": 95,
            "heart_rate": 72,
            "weight": 75
        }, timeout=30)
        record("POST /health-passport/vitals", r.status_code == 200, f"status={r.status_code}")

        r = s.get(f"{BASE_URL}/health-passport", headers=patient_h, timeout=30)
        if r.status_code == 200:
            hp = r.json()
            checks = (
                hp.get("age") == 30 and
                hp.get("gender") == "male" and
                hp.get("blood_type") == "O+" and
                "البنسلين" in (hp.get("allergies") or []) and
                "السكري" in (hp.get("chronic_diseases") or []) and
                isinstance(hp.get("vitals_log"), list) and len(hp["vitals_log"]) >= 1
            )
            record("GET /health-passport (saved data correct)", checks,
                   f"age={hp.get('age')} blood={hp.get('blood_type')} vitals_count={len(hp.get('vitals_log') or [])}")
        else:
            record("GET /health-passport", False, f"status={r.status_code}")

    # ============================ DOCTOR ONBOARDING + VERIFY ============================
    doc_phone = f"+9665566{int(time.time()) % 1000000:06d}"
    r = s.post(f"{BASE_URL}/doctors/onboarding", json={
        "full_name_ar": "د. محمد العتيبي",
        "full_name_en": "Dr. Mohammed Alotaibi",
        "phone": doc_phone,
        "email": "dr.mohammed@example.com",
        "password": "Doctor@123",
        "specialty": "باطنة",
        "sub_specialties": ["السكر"],
        "credentials": "MBBS, MD",
        "title": "استشاري",
        "city": "الرياض",
        "district": "العليا",
        "hospital": "مستشفى الملك فيصل",
        "price_clinic": 350,
        "price_online": 250,
        "price_home": 500,
        "consultation_modes": ["clinic", "online"]
    }, timeout=30)
    if r.status_code != 200:
        record("POST /doctors/onboarding", False, f"status={r.status_code} body={r.text}")
        new_doctor_id = None
    else:
        new_doctor_id = r.json().get("doctor_id")
        record("POST /doctors/onboarding", True, f"id={new_doctor_id} status={r.json().get('status')}")

    if new_doctor_id:
        r = s.post(f"{BASE_URL}/admin/doctors/{new_doctor_id}/verify", headers=admin_h, timeout=30)
        record("POST /admin/doctors/{id}/verify", r.status_code == 200, f"status={r.status_code}")

        # Verify doctor is now active
        r = s.get(f"{BASE_URL}/doctors/{new_doctor_id}", timeout=30)
        if r.status_code == 200:
            d = r.json()
            record("Doctor verify side-effects", d.get("status") == "active" and d.get("license_verified") is True,
                   f"status={d.get('status')} verified={d.get('license_verified')}")
        else:
            record("Doctor verify side-effects", False, f"status={r.status_code}")

    # Create another doctor and test reject
    doc_phone2 = f"+9665577{int(time.time()) % 1000000:06d}"
    r = s.post(f"{BASE_URL}/doctors/onboarding", json={
        "full_name_ar": "د. سارة الحربي",
        "phone": doc_phone2,
        "password": "Doctor@123",
        "specialty": "جلدية",
        "credentials": "MBBS",
        "title": "اخصائي",
        "city": "جدة",
        "district": "الروضة",
        "consultation_modes": ["online"]
    }, timeout=30)
    reject_doctor_id = r.json().get("doctor_id") if r.status_code == 200 else None
    if reject_doctor_id:
        r = s.post(f"{BASE_URL}/admin/doctors/{reject_doctor_id}/reject", headers=admin_h, timeout=30)
        record("POST /admin/doctors/{id}/reject", r.status_code == 200, f"status={r.status_code}")

    # ============================ NEW ADMIN ENDPOINTS: toggle / delete user / order status ============================
    # Toggle the registered patient user (active -> false)
    if patient_id:
        r = s.post(f"{BASE_URL}/admin/users/{patient_id}/toggle", headers=admin_h, timeout=30)
        if r.status_code == 200:
            body = r.json()
            record("POST /admin/users/{id}/toggle (first)", body.get("active") is False,
                   f"active={body.get('active')}")
        else:
            record("POST /admin/users/{id}/toggle (first)", False, f"status={r.status_code} body={r.text}")

        # Toggle again -> back to true
        r = s.post(f"{BASE_URL}/admin/users/{patient_id}/toggle", headers=admin_h, timeout=30)
        if r.status_code == 200:
            body = r.json()
            record("POST /admin/users/{id}/toggle (second)", body.get("active") is True,
                   f"active={body.get('active')}")
        else:
            record("POST /admin/users/{id}/toggle (second)", False, f"status={r.status_code}")

    # Toggle non-existent user => should 404
    r = s.post(f"{BASE_URL}/admin/users/non-existent-uuid-1234/toggle", headers=admin_h, timeout=30)
    record("POST /admin/users/{bad}/toggle returns 404", r.status_code == 404, f"status={r.status_code}")

    # Admin cannot delete self => 400
    r = s.delete(f"{BASE_URL}/admin/users/{admin_id}", headers=admin_h, timeout=30)
    record("DELETE /admin/users/{admin_own_id} => 400", r.status_code == 400,
           f"status={r.status_code} body={r.text}")

    # Create a throwaway user and delete it
    throwaway_phone = f"+9665009{int(time.time()) % 1000000:06d}"
    r = s.post(f"{BASE_URL}/auth/register", json={
        "full_name": "خالد للحذف",
        "phone": throwaway_phone,
        "password": "Pass123",
        "role": "patient"
    }, timeout=30)
    if r.status_code == 200:
        throwaway_id = r.json()["user"]["id"]
        r = s.delete(f"{BASE_URL}/admin/users/{throwaway_id}", headers=admin_h, timeout=30)
        record("DELETE /admin/users/{id} (other user)", r.status_code == 200, f"status={r.status_code}")
        # Verify gone
        r = s.get(f"{BASE_URL}/admin/users", headers=admin_h, timeout=30)
        gone = all(u["id"] != throwaway_id for u in r.json())
        record("Deleted user removed from /admin/users", gone, "")
    else:
        record("DELETE /admin/users/{id} setup", False, f"could not create throwaway user status={r.status_code}")

    # Order status update: create an order with patient_token then update status
    if patient_h:
        # Find a product to order
        r = s.get(f"{BASE_URL}/products?category=medications", timeout=30)
        prods = r.json() if r.status_code == 200 else []
        if prods:
            product = prods[0]
            r = s.post(f"{BASE_URL}/orders", headers=patient_h, json={
                "items": [{"product_id": product["id"], "qty": 2}],
                "payment_method": "cash"
            }, timeout=30)
            if r.status_code == 200:
                order_id = r.json()["id"]
                r = s.post(f"{BASE_URL}/admin/orders/{order_id}/status", headers=admin_h,
                           json={"status": "confirmed"}, timeout=30)
                record("POST /admin/orders/{id}/status -> confirmed", r.status_code == 200,
                       f"status={r.status_code} body={r.text}")
                # Verify
                r = s.get(f"{BASE_URL}/admin/orders", headers=admin_h, timeout=30)
                found = next((o for o in r.json() if o["id"] == order_id), None)
                record("Order status updated to confirmed", found and found.get("status") == "confirmed",
                       f"status={found.get('status') if found else 'order not found'}")
            else:
                record("POST /admin/orders/{id}/status setup", False, f"could not create order status={r.status_code} body={r.text}")
        else:
            record("POST /admin/orders/{id}/status setup", False, "No products available")

    return summary()

def summary():
    failed = [r for r in results if not r[1]]
    print("\n" + "="*60)
    print(f"TOTAL: {len(results)}  PASSED: {len(results)-len(failed)}  FAILED: {len(failed)}")
    print("="*60)
    if failed:
        print("\nFAILED:")
        for n, _, info in failed:
            print(f"  - {n} :: {info}")
    return 0 if not failed else 1

if __name__ == "__main__":
    sys.exit(main())
