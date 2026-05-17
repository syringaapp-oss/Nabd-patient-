"""
Pharmacy Module — Production-ready end-to-end backend tests.
Tests new/updated endpoints per the review request.
Target base: https://flutter-pharmacy.preview.emergentagent.com/api/v2
"""
import os
import sys
import json
import base64
import time
from typing import Any, Dict, Optional

import requests

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"
PATIENT_PHONE = "+966509999999"
PATIENT_PASSWORD = "Test@123"

# 1x1 transparent PNG (89 50 4E 47 ... header) — graceful failure expected from vision provider
TINY_PNG_B64 = (
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII="
)

results = []
def record(name: str, ok: bool, info: str = ""):
    status = "✅" if ok else "❌"
    print(f"{status} {name}  {info}")
    results.append((name, ok, info))


def req(method: str, path: str, token: Optional[str] = None, json_body: Any = None, timeout: int = 30) -> requests.Response:
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return requests.request(method, BASE + path, headers=headers, json=json_body, timeout=timeout)


def login_patient() -> str:
    r = req("POST", "/auth/login", json_body={"phone": PATIENT_PHONE, "password": PATIENT_PASSWORD})
    r.raise_for_status()
    return r.json()["token"]


# =====================================================================
# Tests
# =====================================================================
def test_ai_status():
    r = req("GET", "/ai/status")
    if r.status_code != 200:
        return record("AI /status returns 200", False, f"code={r.status_code} body={r.text[:200]}")
    body = r.json()
    ok = body.get("ok") is True
    provider_ok = "emergent" in str(body.get("provider", "")) and "gpt-4o" in str(body.get("provider", ""))
    key_ok = body.get("key_present") is True
    record("AI /status returns ok:true", ok, f"body={body}")
    record("AI /status provider=emergent:openai/gpt-4o", provider_ok, f"provider={body.get('provider')}")
    record("AI /status key_present=true", key_ok)


def test_ai_triage():
    cases = [
        ({"symptoms": "صداع شديد", "lang": "ar"}, "routine", "المخ والأعصاب"),
        ({"symptoms": "نزيف شديد من الجرح", "lang": "ar"}, "emergency", "الطوارئ"),
        ({"symptoms": "حبوب في الجلد", "lang": "ar"}, "routine", "الجلدية"),
        ({"symptoms": "ألم في الصدر", "lang": "ar"}, "urgent", "أمراض القلب"),
    ]
    for body_in, expected_urgency, expected_spec in cases:
        r = req("POST", "/ai/triage", json_body=body_in)
        if r.status_code != 200:
            record(f"Triage [{body_in['symptoms']}]", False, f"code={r.status_code} body={r.text[:200]}")
            continue
        body = r.json()
        ok = body.get("ok") is True
        urgency_ok = body.get("urgency") == expected_urgency
        suggestions = body.get("specialty_suggestions", [])
        spec_ok = expected_spec in suggestions
        record(
            f"Triage '{body_in['symptoms'][:30]}' → urgency={expected_urgency}, specialty contains {expected_spec}",
            ok and urgency_ok and spec_ok,
            f"got urgency={body.get('urgency')} suggestions={suggestions}",
        )


def test_ai_prescription_ocr():
    r = req("POST", "/ai/prescription-ocr", json_body={"image_base64": TINY_PNG_B64}, timeout=60)
    if r.status_code == 500:
        record("AI /prescription-ocr graceful (no 500)", False, f"5xx! body={r.text[:200]}")
        return
    if r.status_code != 200:
        record("AI /prescription-ocr returns 200", False, f"code={r.status_code}")
        return
    body = r.json()
    # Accept either graceful failure (ok:false + reason) or success with valid schema
    has_items = isinstance(body.get("detected_items"), list)
    has_ai_source = "ai_source" in body
    schema_ok = has_items and has_ai_source and "ok" in body
    record("AI /prescription-ocr returns 200 (no crash)", True)
    record(
        "AI /prescription-ocr schema is valid (detected_items[], ai_source, ok)",
        schema_ok,
        f"ok={body.get('ok')} reason={body.get('reason')} items_n={len(body.get('detected_items', []))} src={body.get('ai_source')}",
    )


def test_ai_medicine_image_search():
    r = req("POST", "/ai/medicine-image-search", json_body={"image_base64": TINY_PNG_B64}, timeout=60)
    if r.status_code == 500:
        record("AI /medicine-image-search graceful (no 500)", False, f"5xx body={r.text[:200]}")
        return
    if r.status_code != 200:
        record("AI /medicine-image-search returns 200", False, f"code={r.status_code}")
        return
    body = r.json()
    schema_ok = "ok" in body and "ai_source" in body
    record("AI /medicine-image-search returns 200 (no crash)", True)
    record(
        "AI /medicine-image-search schema is valid (ok, ai_source)",
        schema_ok,
        f"ok={body.get('ok')} reason={body.get('reason')} src={body.get('ai_source')}",
    )


def test_medicines_categories():
    r = req("GET", "/medicines/categories")
    if r.status_code != 200:
        record("GET /medicines/categories", False, f"code={r.status_code}")
        return None
    arr = r.json()
    ok_shape = isinstance(arr, list) and all(isinstance(x, dict) and "slug" in x and "count" in x for x in arr)
    sorted_ok = all(arr[i]["count"] >= arr[i + 1]["count"] for i in range(len(arr) - 1)) if arr else True
    record("GET /medicines/categories returns [{slug,count}] sorted desc", ok_shape and sorted_ok, f"n={len(arr)} sample={arr[:3]}")


def test_medicines_autocomplete():
    for q in ["او", "aug"]:
        r = req("GET", f"/medicines/autocomplete?q={q}")
        if r.status_code != 200:
            record(f"GET /medicines/autocomplete?q={q}", False, f"code={r.status_code}")
            continue
        arr = r.json()
        ok_shape = isinstance(arr, list) and len(arr) <= 10
        if arr:
            sample = arr[0]
            keys_ok = all(k in sample for k in ("id", "name_ar", "name_en", "active_ingredient", "price"))
        else:
            keys_ok = True
        record(f"GET /medicines/autocomplete?q={q}", ok_shape and keys_ok, f"n={len(arr)} sample={arr[0] if arr else None}")


def test_medicine_details() -> Optional[str]:
    # pick a medicine id from list
    r = req("GET", "/medicines")
    if r.status_code != 200:
        record("GET /medicines", False, f"code={r.status_code}")
        return None
    arr = r.json()
    if not arr:
        record("GET /medicines (>=1)", False, "empty list")
        return None
    med_id = arr[0]["id"]
    r2 = req("GET", f"/medicines/{med_id}/details")
    if r2.status_code != 200:
        record("GET /medicines/:id/details", False, f"code={r2.status_code} body={r2.text[:200]}")
        return med_id
    body = r2.json()
    has_alt = "alternatives" in body and isinstance(body["alternatives"], list)
    ss = body.get("stock_status", {})
    has_stock = (
        isinstance(ss, dict)
        and "aggregate_stock" in ss
        and "pharmacies_count" in ss
        and "in_stock" in ss
    )
    has_med_fields = body.get("id") == med_id and "name_ar" in body
    record(
        f"GET /medicines/{med_id[:8]}/details has medicine + alternatives + stock_status",
        has_alt and has_stock and has_med_fields,
        f"alt_count={len(body.get('alternatives', []))} stock={ss}",
    )
    return med_id


def test_prescription_upload(token: str):
    body_in = {
        "upload_image": TINY_PNG_B64,
        "items": [
            {"name_ar": "بنادول إكسترا", "dose": "500mg", "frequency": "كل 8 ساعات", "duration_days": 5},
        ],
    }
    r = req("POST", "/prescriptions/upload", token=token, json_body=body_in)
    if r.status_code not in (200, 201):
        record("POST /prescriptions/upload", False, f"code={r.status_code} body={r.text[:300]}")
        return
    body = r.json()
    has_items = isinstance(body.get("items"), list) and len(body["items"]) >= 1
    record("POST /prescriptions/upload persists items[]", has_items, f"items_n={len(body.get('items', []))}")
    rx_id = body.get("id")
    # verify in GET /prescriptions/mine
    r2 = req("GET", "/prescriptions/mine", token=token)
    if r2.status_code != 200:
        record("GET /prescriptions/mine", False, f"code={r2.status_code}")
        return
    arr = r2.json()
    found = any((p.get("id") == rx_id) for p in arr)
    record("GET /prescriptions/mine includes uploaded rx", found, f"rx_id={rx_id} list_n={len(arr)}")


def test_order_flow(token: str, med_id: Optional[str]):
    if not med_id:
        record("Order flow", False, "no medicine id available")
        return
    # fetch the medicine to grab name_ar + price
    r0 = req("GET", f"/medicines/{med_id}")
    med = r0.json() if r0.status_code == 200 else {}
    items = [{
        "medicine_id": med_id,
        "qty": 1,
        "price": med.get("price", 10),
        "name_ar": med.get("name_ar", "بنادول"),
        "name_en": med.get("name_en", "Panadol"),
    }]
    body_in = {
        "items": items,
        "delivery_address": {
            "lat": 24.7136,
            "lng": 46.6753,
            "address": "King Fahd Rd",
            "district": "العليا",
            "city": "الرياض",
        },
    }
    r = req("POST", "/orders/create", token=token, json_body=body_in)
    if r.status_code not in (200, 201):
        record("POST /orders/create", False, f"code={r.status_code} body={r.text[:300]}")
        return
    body = r.json()
    state = body.get("state")
    ok_state = state in ("PHARMACY_RECEIVED", "ESCALATED_TO_ADMIN")
    record(
        "POST /orders/create → PHARMACY_RECEIVED or ESCALATED",
        ok_state,
        f"state={state} id={body.get('id')}",
    )
    order_id = body.get("id")

    r2 = req("GET", "/orders/mine", token=token)
    found = r2.status_code == 200 and any(o.get("id") == order_id for o in r2.json())
    record("GET /orders/mine includes new order", found, f"code={r2.status_code}")

    # cancel
    if state == "PHARMACY_RECEIVED":
        r3 = req("POST", f"/orders/{order_id}/cancel", token=token, json_body={"reason": "test-cancel"})
        if r3.status_code not in (200, 201):
            record("POST /orders/:id/cancel → CANCELLED", False, f"code={r3.status_code} body={r3.text[:200]}")
            return
        body3 = r3.json()
        record(
            "POST /orders/:id/cancel → CANCELLED",
            body3.get("state") == "CANCELLED",
            f"state={body3.get('state')}",
        )
    else:
        record(
            "POST /orders/:id/cancel skipped (escalated)",
            True,
            "order escalated; cancel rules may differ",
        )


def test_care_regression():
    r = req("GET", "/care/doctors")
    body = r.json() if r.status_code == 200 else None
    # Backend now returns paginated dict {page,limit,total,items}; also accept plain list
    if isinstance(body, dict) and "items" in body:
        docs = body["items"]
        shape = "paginated"
    elif isinstance(body, list):
        docs = body
        shape = "list"
    else:
        docs = []
        shape = "unknown"
    record("GET /care/doctors (regression)", r.status_code == 200 and len(docs) > 0, f"shape={shape} n={len(docs)}")
    r2 = req("GET", "/care/facilities")
    body2 = r2.json() if r2.status_code == 200 else None
    if isinstance(body2, dict) and "items" in body2:
        facs = body2["items"]
    elif isinstance(body2, list):
        facs = body2
    else:
        facs = []
    record("GET /care/facilities (regression)", r2.status_code == 200 and len(facs) > 0, f"n={len(facs)}")


# =====================================================================
def main() -> int:
    print(f"Testing against: {BASE}\n")
    try:
        token = login_patient()
        print(f"Login OK (patient token={token[:24]}...)\n")
    except Exception as e:
        print(f"FATAL: login failed: {e}")
        return 1

    test_ai_status()
    print()
    test_ai_triage()
    print()
    test_ai_prescription_ocr()
    test_ai_medicine_image_search()
    print()
    test_medicines_categories()
    test_medicines_autocomplete()
    print()
    med_id = test_medicine_details()
    print()
    test_prescription_upload(token)
    print()
    test_order_flow(token, med_id)
    print()
    test_care_regression()

    print("\n========== SUMMARY ==========")
    passed = sum(1 for _, ok, _ in results if ok)
    failed = sum(1 for _, ok, _ in results if not ok)
    print(f"Passed: {passed}/{len(results)}  Failed: {failed}")
    if failed:
        print("\nFailed items:")
        for name, ok, info in results:
            if not ok:
                print(f"  ❌ {name}  →  {info}")
    return 0 if failed == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
