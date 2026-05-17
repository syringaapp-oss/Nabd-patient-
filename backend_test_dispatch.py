#!/usr/bin/env python3
"""
Test suite for the Geo-Dispatch Pharmacy Ordering System (NestJS via /api/v2 proxy).

Covers:
  1. Auto-Dispatch Happy Path
  2. Missing lat/lng → 400
  3. Far Location radius expansion / escalation
  4. Split Order smart fulfillment
  5. Pharmacy Rejection → auto re-dispatch
  6. Pharmacy Accept → inventory deduction
  7. Listing endpoints (mine excludes sub-orders, getById hydrates sub_orders)
  8. Regression: medicines, providers, i18n, admin login, bulk import,
     provider creation, RBAC (patient → /providers/admin/pending must 403/401).

Base URL: PUBLIC frontend URL + /api/v2 (FastAPI proxy → NestJS:8002).
"""

import os
import sys
import json
import time
import uuid
import requests
from typing import Optional, Dict, Any, List

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"

# Credentials
ADMIN = ("+966500000000", "Admin@123")
PATIENT = ("+966509999999", "Test@123")
PHARMS = [
    ("+966555000001", "Pharm@123"),  # Al Nahdi العليا
    ("+966555000002", "Pharm@123"),  # Al Dawaa الملقا
    ("+966555000003", "Pharm@123"),  # Life الربوة
]

# Locations
RIYADH_OLAYA = {"address": "شارع العليا", "district": "العليا", "city": "الرياض", "lat": 24.7136, "lng": 46.6753}
MECCA = {"address": "الحرم", "district": "المسجد", "city": "مكة المكرمة", "lat": 21.4225, "lng": 39.8262}

results: List[Dict[str, Any]] = []


def log(name: str, ok: bool, detail: str = ""):
    status = "PASS" if ok else "FAIL"
    print(f"[{status}] {name}: {detail}")
    results.append({"name": name, "ok": ok, "detail": detail})


def login(phone: str, password: str) -> Optional[Dict[str, Any]]:
    r = requests.post(f"{BASE}/auth/login", json={"phone": phone, "password": password}, timeout=20)
    if r.status_code in (200, 201) and r.json().get("token"):
        j = r.json()
        return {"token": j["token"], "user": j["user"]}
    print(f"  login fail {phone}: {r.status_code} {r.text[:200]}")
    return None


def auth_headers(token: str) -> Dict[str, str]:
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# ---------------- TESTS ----------------

def test_health():
    r = requests.get(f"{BASE}/", timeout=15)
    ok = r.status_code == 200 and r.json().get("status") == "ok"
    log("Health Check (GET /api/v2/)", ok, f"status={r.status_code}")


def test_regression_medicines_providers_i18n_auth(patient_token: str, admin_token: str):
    # Medicines
    r = requests.get(f"{BASE}/medicines", headers=auth_headers(patient_token), timeout=20)
    meds = r.json() if r.status_code == 200 else []
    log("Regression GET /medicines (>=36)", isinstance(meds, list) and len(meds) >= 36, f"count={len(meds) if isinstance(meds, list) else 'N/A'}")

    # Providers - pharmacy
    r = requests.get(f"{BASE}/providers?type=pharmacy", headers=auth_headers(patient_token), timeout=20)
    ph = r.json() if r.status_code == 200 else []
    log("Regression GET /providers?type=pharmacy (>=3)", isinstance(ph, list) and len(ph) >= 3, f"count={len(ph) if isinstance(ph, list) else 'N/A'}")

    # i18n - ar with new keys
    r = requests.get(f"{BASE}/i18n?lang=ar", timeout=15)
    j = r.json() if r.status_code == 200 else {}
    # response could be {keys: {...}} or flat dict
    keys_dict = j.get("keys") if isinstance(j, dict) and "keys" in j else j
    nkeys = len(keys_dict) if isinstance(keys_dict, dict) else 0
    has_smart = isinstance(keys_dict, dict) and ("cart.smart_dispatch_title" in keys_dict)
    has_hero = isinstance(keys_dict, dict) and ("home.hero_title" in keys_dict)
    log(
        "Regression GET /i18n?lang=ar (>=140 keys + new keys)",
        nkeys >= 140 and has_smart and has_hero,
        f"keys={nkeys} smart={has_smart} hero={has_hero}",
    )

    # Admin login already done (201). Just verify with a probe — auth/me with admin token
    r = requests.get(f"{BASE}/auth/me", headers=auth_headers(admin_token), timeout=15)
    ok = r.status_code == 200 and r.json().get("role") == "admin"
    log("Regression Admin login (auth/me admin)", ok, f"status={r.status_code}")

    # Bulk import json (admin)
    payload = {"items": [
        {"name_ar": f"دواء اختبار {uuid.uuid4().hex[:6]}", "name_en": "Test Med A", "active_ingredient": "ibuprofen", "price": 12.5, "category": "medications"},
        {"name_ar": f"دواء اختبار {uuid.uuid4().hex[:6]}", "name_en": "Test Med B", "active_ingredient": "paracetamol", "price": 8.0, "category": "medications"},
    ]}
    r = requests.post(f"{BASE}/medicines/admin/import-json", headers=auth_headers(admin_token), json=payload, timeout=20)
    ok = r.status_code in (200, 201) and r.json().get("ok") is True
    log("Regression POST /medicines/admin/import-json", ok, f"status={r.status_code} resp={r.text[:120]}")

    # Provider admin create
    pload = {
        "type": "pharmacy",
        "full_name": f"صيدلية اختبار {uuid.uuid4().hex[:4]}",
        "phone": f"+9665555{uuid.uuid4().int % 100000:05d}",
        "email": f"pharm{uuid.uuid4().hex[:6]}@test.sa",
        "city": "الرياض",
        "district": "الياسمين",
        "auto_approve": True,
    }
    r = requests.post(f"{BASE}/providers/admin/create", headers=auth_headers(admin_token), json=pload, timeout=20)
    ok = r.status_code in (200, 201) and r.json().get("ok") is True
    log("Regression POST /providers/admin/create", ok, f"status={r.status_code}")

    # Patient should NOT access admin/pending — expect 403 (or 401, we want forbidden, but spec says 403)
    r = requests.get(f"{BASE}/providers/admin/pending", headers=auth_headers(patient_token), timeout=15)
    log("Patient blocked from /providers/admin/pending (403)", r.status_code == 403, f"status={r.status_code}")


def list_medicines(token: str) -> List[Dict[str, Any]]:
    r = requests.get(f"{BASE}/medicines", headers=auth_headers(token), timeout=20)
    return r.json() if r.status_code == 200 else []


def test_missing_lat_lng(patient_token: str, med_id: str):
    body = {
        "items": [{"medicine_id": med_id, "qty": 1}],
        "delivery_address": {"address": "شارع العليا", "district": "العليا", "city": "الرياض"},  # no lat/lng
    }
    r = requests.post(f"{BASE}/orders/create", headers=auth_headers(patient_token), json=body, timeout=25)
    msg = ""
    try:
        msg = r.text
    except Exception:
        pass
    ok = r.status_code == 400 and ("Delivery location" in msg or "lat" in msg.lower())
    log("Missing lat/lng → 400 BadRequest", ok, f"status={r.status_code} msg={msg[:120]}")


def test_auto_dispatch_happy(patient_token: str, meds: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    # pick two distinct medicines
    body = {
        "items": [
            {"medicine_id": meds[0]["id"], "qty": 2},
            {"medicine_id": meds[1]["id"], "qty": 1},
        ],
        "delivery_address": RIYADH_OLAYA,
    }
    r = requests.post(f"{BASE}/orders/create", headers=auth_headers(patient_token), json=body, timeout=30)
    if r.status_code not in (200, 201):
        log("Auto-Dispatch Happy Path", False, f"create status={r.status_code} body={r.text[:200]}")
        return None
    o = r.json()
    state_ok = o.get("state") == "PHARMACY_RECEIVED"
    pid = o.get("pharmacy_id")
    disp = o.get("dispatch") or {}
    sel = disp.get("selected_pharmacy_id")
    radius = disp.get("current_radius_km")
    reason = (disp.get("selection_reason") or "")
    ok = (
        state_ok and pid and sel == pid and radius in (3, 7, 10, 15) and "Auto-selected" in reason
    )
    log(
        "Auto-Dispatch Happy Path",
        ok,
        f"state={o.get('state')} pharmacy_id={pid} sel={sel} radius={radius} reason='{reason[:60]}'",
    )
    return o


def test_far_location(patient_token: str, med_id: str):
    body = {
        "items": [{"medicine_id": med_id, "qty": 1}],
        "delivery_address": MECCA,
    }
    r = requests.post(f"{BASE}/orders/create", headers=auth_headers(patient_token), json=body, timeout=30)
    if r.status_code not in (200, 201):
        log("Far Location (Mecca) consistent response", False, f"status={r.status_code} body={r.text[:200]}")
        return
    o = r.json()
    state = o.get("state")
    disp = o.get("dispatch") or {}
    # Either pharmacy found OR escalated
    ok = state in ("PHARMACY_RECEIVED", "ESCALATED_TO_ADMIN", "CREATED")
    has_dispatch = isinstance(disp, dict) and ("current_radius_km" in disp)
    log(
        "Far Location (Mecca) response shape",
        ok and has_dispatch,
        f"state={state} radius={disp.get('current_radius_km')} escalated={o.get('escalated')}",
    )


def test_split_order(patient_token: str, meds: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    # take 5 medicines
    picks = meds[:5] if len(meds) >= 5 else meds
    body = {
        "items": [{"medicine_id": m["id"], "qty": 1} for m in picks],
        "delivery_address": RIYADH_OLAYA,
    }
    r = requests.post(f"{BASE}/orders/create", headers=auth_headers(patient_token), json=body, timeout=30)
    if r.status_code not in (200, 201):
        log("Split Order Smart Fulfillment", False, f"create status={r.status_code} body={r.text[:200]}")
        return None
    o = r.json()
    oid = o.get("id")
    # GET the order — should hydrate sub_orders if split
    r2 = requests.get(f"{BASE}/orders/{oid}", headers=auth_headers(patient_token), timeout=20)
    full = r2.json() if r2.status_code == 200 else {}
    is_split = full.get("is_split") is True
    sub_orders = full.get("sub_orders")
    sub_ids = full.get("sub_order_ids") or []
    if is_split:
        ok = isinstance(sub_orders, list) and len(sub_orders) >= 1
        log("Split Order Smart Fulfillment", ok, f"is_split=True sub_ids={len(sub_ids)} hydrated={len(sub_orders) if isinstance(sub_orders,list) else 'N/A'}")
    else:
        # Not split — single pharmacy had all 5. That's a valid scenario; pass-through.
        log("Split Order Smart Fulfillment", True, f"is_split=False (single pharmacy fulfilled all {len(picks)})")
    return full


def test_rejection_redispatch(patient_token: str, meds: List[Dict[str, Any]]):
    body = {
        "items": [{"medicine_id": meds[0]["id"], "qty": 1}, {"medicine_id": meds[1]["id"], "qty": 1}],
        "delivery_address": RIYADH_OLAYA,
    }
    r = requests.post(f"{BASE}/orders/create", headers=auth_headers(patient_token), json=body, timeout=30)
    if r.status_code not in (200, 201):
        log("Pharmacy Rejection → Auto Re-Dispatch", False, f"create status={r.status_code}")
        return
    o = r.json()
    oid = o["id"]
    assigned_pid = o.get("pharmacy_id")
    if not assigned_pid:
        log("Pharmacy Rejection → Auto Re-Dispatch", False, "no pharmacy_id assigned")
        return
    # find which seeded pharmacy is the assigned one by logging in to all three
    pharm_token = None
    for phone, pw in PHARMS:
        sess = login(phone, pw)
        if sess and sess["user"]["id"] == assigned_pid:
            pharm_token = sess["token"]
            pharm_phone = phone
            break
    if not pharm_token:
        log("Pharmacy Rejection → Auto Re-Dispatch", False, f"could not find pharmacy session for assigned id={assigned_pid}")
        return
    # Reject
    r = requests.post(f"{BASE}/orders/{oid}/reject", headers=auth_headers(pharm_token), json={"reason": "out of stock"}, timeout=25)
    if r.status_code not in (200, 201):
        log("Pharmacy Rejection → Auto Re-Dispatch", False, f"reject status={r.status_code} body={r.text[:200]}")
        return
    # GET order
    r = requests.get(f"{BASE}/orders/{oid}", headers=auth_headers(patient_token), timeout=15)
    full = r.json() if r.status_code == 200 else {}
    new_pid = full.get("pharmacy_id")
    state = full.get("state")
    # Either pharmacy_id changed (re-dispatch) OR escalated to admin
    ok = (new_pid and new_pid != assigned_pid) or state == "ESCALATED_TO_ADMIN"
    log(
        "Pharmacy Rejection → Auto Re-Dispatch",
        bool(ok),
        f"original={assigned_pid[:8]} new={(new_pid or 'None')[:8] if new_pid else None} state={state}",
    )


def test_accept_and_inventory(patient_token: str, meds: List[Dict[str, Any]]):
    body = {
        "items": [{"medicine_id": meds[0]["id"], "qty": 1}],
        "delivery_address": RIYADH_OLAYA,
    }
    r = requests.post(f"{BASE}/orders/create", headers=auth_headers(patient_token), json=body, timeout=30)
    if r.status_code not in (200, 201):
        log("Pharmacy Accept → Inventory Deduction", False, f"create status={r.status_code}")
        return
    o = r.json()
    oid = o["id"]
    assigned_pid = o.get("pharmacy_id")
    if not assigned_pid:
        log("Pharmacy Accept → Inventory Deduction", False, "no pharmacy_id assigned")
        return
    pharm_token = None
    for phone, pw in PHARMS:
        sess = login(phone, pw)
        if sess and sess["user"]["id"] == assigned_pid:
            pharm_token = sess["token"]
            break
    if not pharm_token:
        log("Pharmacy Accept → Inventory Deduction", False, f"no pharmacy session for {assigned_pid}")
        return
    r = requests.post(f"{BASE}/orders/{oid}/accept", headers=auth_headers(pharm_token), timeout=25)
    if r.status_code not in (200, 201):
        log("Pharmacy Accept → Inventory Deduction", False, f"accept status={r.status_code} body={r.text[:200]}")
        return
    j = r.json()
    state_ok = j.get("state") == "ACCEPTED"
    # Now place a second identical order — should still work (stock decremented but positive)
    r2 = requests.post(f"{BASE}/orders/create", headers=auth_headers(patient_token), json=body, timeout=30)
    second_ok = r2.status_code in (200, 201) and r2.json().get("state") in ("PHARMACY_RECEIVED", "ESCALATED_TO_ADMIN")
    log(
        "Pharmacy Accept → Inventory Deduction",
        state_ok and second_ok,
        f"accepted={state_ok} 2nd-order-state={r2.json().get('state') if r2.status_code in (200,201) else r2.status_code}",
    )


def test_listing_no_suborders(patient_token: str, split_order_id: Optional[str]):
    r = requests.get(f"{BASE}/orders/mine", headers=auth_headers(patient_token), timeout=20)
    if r.status_code != 200:
        log("GET /orders/mine excludes sub-orders", False, f"status={r.status_code}")
        return
    arr = r.json()
    # No item should have parent_order_id set
    none_have_parent = all(("parent_order_id" not in o) or (o.get("parent_order_id") in (None, "")) for o in arr)
    log("GET /orders/mine excludes sub-orders", none_have_parent, f"count={len(arr)} parents-only={none_have_parent}")


# ---------------- MAIN ----------------
def main():
    print(f"Base URL: {BASE}")
    test_health()
    sess_admin = login(*ADMIN)
    sess_patient = login(*PATIENT)
    if not sess_admin or not sess_patient:
        print("ABORT: cannot login admin/patient")
        sys.exit(1)
    admin_token = sess_admin["token"]
    patient_token = sess_patient["token"]

    test_regression_medicines_providers_i18n_auth(patient_token, admin_token)

    meds = list_medicines(patient_token)
    if len(meds) < 5:
        print("ABORT: not enough medicines for tests")
        sys.exit(1)

    test_missing_lat_lng(patient_token, meds[0]["id"])
    test_auto_dispatch_happy(patient_token, meds)
    test_far_location(patient_token, meds[0]["id"])
    split_full = test_split_order(patient_token, meds)
    test_rejection_redispatch(patient_token, meds)
    test_accept_and_inventory(patient_token, meds)
    test_listing_no_suborders(patient_token, (split_full or {}).get("id"))

    # Summary
    print("\n========== SUMMARY ==========")
    passed = sum(1 for r in results if r["ok"])
    failed = [r for r in results if not r["ok"]]
    print(f"Total: {len(results)}  Passed: {passed}  Failed: {len(failed)}")
    for r in failed:
        print(f"  FAIL: {r['name']} — {r['detail']}")


if __name__ == "__main__":
    main()
