"""
Pharmacy v2 — Critical bug fix re-verification.
Targets: orders/create regression, body limit, prescription manual entries,
reorder, expanded catalog (>=90 medicines, 6 categories), autocomplete Arabic,
care regression.

Base: https://flutter-pharmacy.preview.emergentagent.com/api/v2
"""
import sys
import base64
import os
from typing import Any, Optional
import requests

BASE = "https://flutter-pharmacy.preview.emergentagent.com/api/v2"
PHONE = "+966509999999"
PASSWORD = "Test@123"

results = []


def record(name: str, ok: bool, info: str = ""):
    mark = "✅" if ok else "❌"
    print(f"{mark} {name}  {info}")
    results.append((name, ok, info))


def req(method: str, path: str, token: Optional[str] = None, json_body: Any = None, timeout: int = 45) -> requests.Response:
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.request(method, BASE + path, headers=h, json=json_body, timeout=timeout)


def login() -> str:
    r = req("POST", "/auth/login", json_body={"phone": PHONE, "password": PASSWORD})
    r.raise_for_status()
    return r.json()["token"]


# ---------------------------------------------------------------------------
def test_medicines_count_and_categories():
    r = req("GET", "/medicines")
    if r.status_code != 200:
        record("GET /medicines", False, f"code={r.status_code} body={r.text[:200]}")
        return None
    arr = r.json()
    # could be paginated
    if isinstance(arr, dict) and "items" in arr:
        items = arr["items"]
        total = arr.get("total", len(items))
    else:
        items = arr
        total = len(arr)
    record(
        f"GET /medicines returns >=90 items (catalog expansion)",
        total >= 90,
        f"got total={total} (returned in payload n={len(items)})",
    )

    rc = req("GET", "/medicines/categories")
    if rc.status_code != 200:
        record("GET /medicines/categories", False, f"code={rc.status_code}")
        return items
    cats = rc.json()
    n_cats = len(cats) if isinstance(cats, list) else 0
    record(f"GET /medicines/categories returns 6 categories", n_cats == 6, f"n={n_cats} cats={[c.get('slug') for c in cats] if isinstance(cats, list) else cats}")
    return items


def test_autocomplete_arabic_and_english():
    for q, label in [("بان", "Arabic بان (Panadol family)"), ("pana", "English pana")]:
        r = req("GET", f"/medicines/autocomplete?q={q}")
        if r.status_code != 200:
            record(f"GET /medicines/autocomplete?q={q}", False, f"code={r.status_code}")
            continue
        arr = r.json()
        ok = isinstance(arr, list) and len(arr) >= 1
        sample_names = [(it.get("name_ar"), it.get("name_en")) for it in arr[:5]] if isinstance(arr, list) else []
        # check if Panadol family is in matches for بان or pana
        names_combined = " ".join([f"{a} {b}" for a, b in sample_names]).lower()
        panadol_present = ("بنادول" in names_combined) or ("panadol" in names_combined)
        record(
            f"autocomplete q={q} ({label}) returns Panadol-family matches",
            ok and panadol_present,
            f"n={len(arr) if isinstance(arr,list) else 0} sample={sample_names[:3]}",
        )


def test_order_create_regression(token: str, items_in_catalog) -> Optional[str]:
    """1) POST /orders/create regression — should be 201 NOT 500 (VersionError fix)"""
    if not items_in_catalog:
        record("Order create regression", False, "no catalog medicines available")
        return None
    # Find Panadol if present, else use first
    chosen = None
    for m in items_in_catalog:
        if "بنادول" in (m.get("name_ar") or "") or "panadol" in (m.get("name_en") or "").lower():
            chosen = m
            break
    if not chosen:
        chosen = items_in_catalog[0]

    body = {
        "items": [
            {
                "medicine_id": chosen["id"],
                "qty": 2,
                "name_ar": chosen.get("name_ar", "بنادول"),
                "price": chosen.get("price", 12),
            }
        ],
        "delivery_address": {
            "lat": 24.7136,
            "lng": 46.6753,
            "address": "الرياض حي الورود",
            "city": "الرياض",
            "district": "الورود",
        },
        "contact": {"name": "تجربة", "phone": "+966509999999"},
        "payment_method": "cash",
    }
    r = req("POST", "/orders/create", token=token, json_body=body)
    if r.status_code == 500:
        record("POST /orders/create — REGRESSION (no 500/VersionError)", False, f"500! body={r.text[:300]}")
        return None
    if r.status_code != 201 and r.status_code != 200:
        record("POST /orders/create — returns 201", False, f"code={r.status_code} body={r.text[:300]}")
        return None
    body_out = r.json()
    state = body_out.get("state")
    ok_state = state in ("PHARMACY_RECEIVED", "ESCALATED_TO_ADMIN")
    record(
        f"POST /orders/create returns 201 with valid state (regression no VersionError)",
        ok_state,
        f"state={state} id={body_out.get('id')}",
    )
    return body_out.get("id")


def test_order_create_with_large_image(token: str, items_in_catalog):
    """2) Body limit smoke test — order with a custom_image of ~300KB base64."""
    if not items_in_catalog:
        record("order create body-limit smoke", False, "no medicines")
        return
    chosen = items_in_catalog[0]
    # generate ~300KB random base64 string
    raw = os.urandom(220 * 1024)  # 220KB random -> ~300KB base64
    big_b64 = base64.b64encode(raw).decode("ascii")
    body = {
        "items": [
            {
                "medicine_id": chosen["id"],
                "qty": 1,
                "name_ar": chosen.get("name_ar", "بنادول"),
                "price": chosen.get("price", 10),
                "custom_image": big_b64,
            }
        ],
        "delivery_address": {
            "lat": 24.7136,
            "lng": 46.6753,
            "address": "الرياض حي الورود",
            "city": "الرياض",
            "district": "الورود",
        },
        "contact": {"name": "تجربة", "phone": "+966509999999"},
        "payment_method": "cash",
    }
    r = req("POST", "/orders/create", token=token, json_body=body, timeout=60)
    ok = r.status_code in (200, 201)
    record(
        f"POST /orders/create with ~300KB custom_image — body limit smoke (201, no 413)",
        ok,
        f"code={r.status_code} body={'' if ok else r.text[:200]} payload_kb={len(big_b64)//1024}",
    )


def test_prescription_upload_name_only(token: str):
    """3) prescriptions/upload with items using only `name` (NOT name_ar)."""
    body = {
        "items": [
            {"name": "Augmentin 1g", "dose": "1g", "frequency": "كل 12 ساعة", "duration_days": 7},
            {"name": "Vitamin D3", "dose": "1000 IU"},
        ],
    }
    r = req("POST", "/prescriptions/upload", token=token, json_body=body)
    if r.status_code not in (200, 201):
        record(
            "POST /prescriptions/upload with items using only 'name' (no name_ar)",
            False,
            f"code={r.status_code} body={r.text[:300]}",
        )
        return
    out = r.json()
    rx_id = out.get("id")
    items = out.get("items") or []
    has_items = len(items) >= 1
    record(
        "POST /prescriptions/upload accepts items with only 'name' field",
        has_items,
        f"rx_id={rx_id} items_n={len(items)}",
    )

    # GET /prescriptions/mine — verify has_manual_entries: true
    r2 = req("GET", "/prescriptions/mine", token=token)
    if r2.status_code != 200:
        record("GET /prescriptions/mine after upload", False, f"code={r2.status_code}")
        return
    arr = r2.json()
    found = None
    for p in arr:
        if p.get("id") == rx_id:
            found = p
            break
    if not found:
        record("GET /prescriptions/mine includes new Rx", False, f"rx_id={rx_id} list_n={len(arr)}")
        return
    has_manual = found.get("has_manual_entries") is True
    record(
        "Rx has_manual_entries=true",
        has_manual,
        f"flag={found.get('has_manual_entries')} keys={list(found.keys())[:12]}",
    )


def test_reorder(token: str, order_id: Optional[str]):
    """4) POST /orders/:id/reorder → new order id, in /orders/mine."""
    if not order_id:
        record("Reorder", False, "no original order id available")
        return
    r = req("POST", f"/orders/{order_id}/reorder", token=token, json_body={})
    if r.status_code not in (200, 201):
        record("POST /orders/:id/reorder", False, f"code={r.status_code} body={r.text[:300]}")
        return
    out = r.json()
    new_id = out.get("id")
    record(
        f"POST /orders/{order_id[:8]}/reorder returns new order id",
        bool(new_id) and new_id != order_id,
        f"new_id={new_id}",
    )
    # confirm in /mine
    r2 = req("GET", "/orders/mine", token=token)
    if r2.status_code != 200:
        record("GET /orders/mine after reorder", False, f"code={r2.status_code}")
        return
    arr = r2.json()
    found = any(o.get("id") == new_id for o in arr)
    record("/orders/mine contains the reordered order", found, f"n={len(arr)}")


def test_care_regression():
    """7) Regression checks on Care module."""
    r = req("GET", "/care/doctors")
    body = r.json() if r.status_code == 200 else None
    if isinstance(body, dict) and "items" in body:
        docs = body["items"]
    elif isinstance(body, list):
        docs = body
    else:
        docs = []
    record("GET /care/doctors regression", r.status_code == 200 and len(docs) > 0, f"n={len(docs)}")

    r2 = req("GET", "/care/facilities")
    body2 = r2.json() if r2.status_code == 200 else None
    if isinstance(body2, dict) and "items" in body2:
        facs = body2["items"]
    elif isinstance(body2, list):
        facs = body2
    else:
        facs = []
    record("GET /care/facilities regression", r2.status_code == 200 and len(facs) > 0, f"n={len(facs)}")


def main() -> int:
    print(f"Testing against: {BASE}\n")
    try:
        token = login()
        print(f"Login OK (token={token[:24]}...)\n")
    except Exception as e:
        print(f"FATAL: login failed: {e}")
        return 1

    # 5) catalog count + categories
    items = test_medicines_count_and_categories()
    print()
    # 6) autocomplete
    test_autocomplete_arabic_and_english()
    print()
    # 1) order create regression
    order_id = test_order_create_regression(token, items or [])
    print()
    # 2) body limit smoke
    test_order_create_with_large_image(token, items or [])
    print()
    # 3) prescription with `name` only
    test_prescription_upload_name_only(token)
    print()
    # 4) reorder
    test_reorder(token, order_id)
    print()
    # 7) regression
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
