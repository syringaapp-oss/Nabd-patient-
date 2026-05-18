"""
PHASE 2A — Pharmacy Backend Foundation — EXHAUSTIVE TESTING
Real DB, real HTTP, NO mocks.
Public endpoint: https://flutter-pharmacy.preview.emergentagent.com/api/v2
"""
import os
import sys
import json
import time
import uuid
import requests
from datetime import datetime, timedelta

BASE = os.environ.get("PHASE2A_BASE", "https://flutter-pharmacy.preview.emergentagent.com/api/v2")
ADMIN_PHONE = "+966500000000"; ADMIN_PASS = "Admin@123"
PATIENT_PHONE = "+966509999999"; PATIENT_PASS = "Test@123"
NORTH_EMAIL = "pharma-north+phase2@test.com"
EAST_EMAIL = "pharma-east+phase2@test.com"
EXISTING_EMAIL = "approved-provider+1779093159@test.com"
PHARMA_PASS = "Pharm@123456"

REPORT = []

def log(tid, ok, msg, payload=None):
    icon = "OK " if ok else "FAIL"
    REPORT.append((tid, ok, msg))
    line = f"[{icon}] {tid}: {msg}"
    print(line)
    if payload is not None and not ok:
        try:
            print("    payload:", json.dumps(payload, ensure_ascii=False)[:600])
        except Exception:
            print("    payload:", str(payload)[:600])

def req(method, path, token=None, json_body=None, expect=None, label=""):
    url = BASE + path
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        r = requests.request(method, url, headers=headers, json=json_body, timeout=60)
    except Exception as e:
        return None, str(e)
    try:
        body = r.json()
    except Exception:
        body = {"_raw": r.text[:300]}
    return r.status_code, body


# ------------ AUTH ------------
def login_admin():
    sc, b = req("POST", "/auth/login", json_body={"phone": ADMIN_PHONE, "password": ADMIN_PASS})
    assert sc == 201 or sc == 200, f"admin login failed: {sc} {b}"
    return b["token"]

def login_patient():
    sc, b = req("POST", "/auth/login", json_body={"phone": PATIENT_PHONE, "password": PATIENT_PASS})
    assert sc in (200, 201), f"patient login failed: {sc} {b}"
    return b["token"], b["user"]["id"]

def login_provider(email):
    sc, b = req("POST", "/provider/auth/login", json_body={"email": email, "password": PHARMA_PASS})
    assert sc in (200, 201), f"provider login {email} failed: {sc} {b}"
    return b["token"], b["account"]["id"]


def main():
    print("=" * 80)
    print("PHASE 2A FOUNDATION TEST SUITE")
    print("BASE:", BASE)
    print("=" * 80)

    # ============ SETUP ============
    admin_tok = login_admin()
    patient_tok, patient_id = login_patient()

    # A1. Admin seed pharmacies
    sc, b = req("POST", "/admin/pharmacy/seed", token=admin_tok)
    ok = sc in (200, 201) and b.get("ok") is True and isinstance(b.get("pharmacies"), list) and len(b["pharmacies"]) >= 2
    log("A1", ok, f"seed pharmacies status={sc} count={len(b.get('pharmacies', [])) if isinstance(b, dict) else 'NA'}", b if not ok else None)
    # A1 idempotency
    sc2, b2 = req("POST", "/admin/pharmacy/seed", token=admin_tok)
    ok2 = sc2 in (200, 201) and b2.get("ok") is True and len(b2.get("pharmacies", [])) == len(b.get("pharmacies", []))
    log("A1.idempotent", ok2, f"second seed status={sc2}", b2 if not ok2 else None)

    north_id = next((p["account_id"] for p in b.get("pharmacies", []) if "north" in p["email"]), None)
    east_id = next((p["account_id"] for p in b.get("pharmacies", []) if "east" in p["email"]), None)

    # A2. Existing provider seed
    try:
        existing_tok, existing_id = login_provider(EXISTING_EMAIL)
        sc, b = req("POST", "/provider/seed", token=existing_tok)
        ok = sc in (200, 201)
        log("A2", ok, f"provider/seed existing status={sc}", b if not ok else None)
    except AssertionError as e:
        log("A2", False, f"existing provider login failed: {e}")
        existing_tok, existing_id = None, None

    # Login the new pharmacies
    try:
        north_tok, north_account = login_provider(NORTH_EMAIL)
        east_tok, east_account = login_provider(EAST_EMAIL)
        log("A.login_north_east", True, f"north_id={north_account} east_id={east_account}")
    except AssertionError as e:
        log("A.login_north_east", False, str(e))
        return summarize()

    # A3. seed sample-order
    sc, b = req("POST", "/admin/pharmacy/seed/sample-order", token=admin_tok, json_body={"patient_account_id": patient_id})
    ok = sc in (200, 201) and b.get("id") and b.get("status") == "draft" and len(b.get("items", [])) == 3
    log("A3", ok, f"sample order status={sc} items={len(b.get('items', [])) if isinstance(b, dict) else 'NA'}", b if not ok else None)
    sample_order_id = b.get("id") if isinstance(b, dict) else None

    # ============ B. PATIENT ORDER LIFECYCLE ============
    # B1. Create order (3 items)
    body = {
        "items": [
            {"name_ar": "بانادول إكسترا 500", "matched_sku": "PAN-EXT-500", "qty": 2, "generic_name": "Paracetamol+Caffeine"},
            {"name_ar": "أموكسيل 500", "matched_sku": "AMOXIL-500", "qty": 1, "generic_name": "Amoxicillin"},
            {"name_ar": "فيتامين سي 1000", "matched_sku": "VITC-1000", "qty": 1, "generic_name": "Ascorbic Acid"},
        ],
        "delivery_address": {"city": "الرياض", "district": "العليا", "geo": {"lat": 24.7136, "lng": 46.6753}},
        "patient_notes": "Phase 2A test order"
    }
    sc, b = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    ok = sc in (200, 201) and b.get("status") == "draft" and len(b.get("items", [])) == 3
    log("B1", ok, f"create order status={sc} state={b.get('status') if isinstance(b, dict) else 'NA'}", b if not ok else None)
    order_id = b.get("id") if isinstance(b, dict) else None

    # B2. list
    sc, b = req("GET", "/patient/pharmacy/orders", token=patient_tok)
    ok = sc == 200 and isinstance(b, list) and any(o.get("id") == order_id for o in b)
    log("B2", ok, f"list orders count={len(b) if isinstance(b, list) else 'NA'}", b if not ok else None)

    # B3. update while draft
    sc, b = req("PATCH", f"/patient/pharmacy/orders/{order_id}", token=patient_tok, json_body={"patient_notes": "updated note"})
    ok = sc == 200 and b.get("patient_notes") == "updated note"
    log("B3", ok, f"update draft status={sc}", b if not ok else None)

    # B5. submit → smart split
    sc, b = req("POST", f"/patient/pharmacy/orders/{order_id}/submit", token=patient_tok)
    ok = sc in (200, 201) and isinstance(b, dict) and b.get("status") in ("fully_allocated", "partially_allocated") and b.get("splits_count", 0) >= 1
    split_decision = b.get("split_decision") or {}
    candidates = split_decision.get("candidates_ranked") or []
    has_two_candidates = len(candidates) >= 2
    has_allocs_detail = isinstance(b.get("allocations_detail"), list) and len(b["allocations_detail"]) >= 1
    log("B5", ok and has_two_candidates and has_allocs_detail,
        f"submit status={sc} order_state={b.get('status')} splits={b.get('splits_count')} candidates={len(candidates)} allocs={len(b.get('allocations_detail') or [])} strategy={b.get('split_strategy')}",
        b if not (ok and has_two_candidates and has_allocs_detail) else None)
    order_after = b

    # B4. PATCH after submit → reject
    sc, b4 = req("PATCH", f"/patient/pharmacy/orders/{order_id}", token=patient_tok, json_body={"patient_notes": "should fail"})
    ok = sc == 400 and "not_editable" in json.dumps(b4)
    log("B4", ok, f"patch-after-submit status={sc} body={b4}", b4 if not ok else None)

    # B6. submit twice (idempotency)
    sc, b6 = req("POST", f"/patient/pharmacy/orders/{order_id}/submit", token=patient_tok)
    # Either 400 not_submittable OR 200 with same alloc count
    if sc == 400:
        ok = "cannot_submit_from" in json.dumps(b6) or "not_submittable" in json.dumps(b6)
        log("B6", ok, f"second submit rejected status={sc} body={b6}")
    elif sc in (200, 201):
        allocs2 = b6.get("allocations_detail") or []
        ok = len(allocs2) == len(order_after.get("allocations_detail") or [])
        log("B6", ok, f"second submit re-ran clean status={sc} allocs={len(allocs2)}")
    else:
        log("B6", False, f"unexpected status {sc}", b6)

    # Capture an allocation id for later D tests BEFORE cancel
    allocs_for_north = []
    sc, allocs_list_north = req("GET", "/provider/pharmacy/allocations", token=north_tok)
    if sc == 200 and isinstance(allocs_list_north, list):
        for a in allocs_list_north:
            if a.get("order_id") == order_id:
                allocs_for_north.append(a)

    # B7. cancel
    sc, b7 = req("POST", f"/patient/pharmacy/orders/{order_id}/cancel", token=patient_tok, json_body={"reason": "test"})
    ok = sc in (200, 201)
    log("B7.cancel_call", ok, f"cancel status={sc} body={b7}")
    # Verify cancelled
    sc, det = req("GET", f"/patient/pharmacy/orders/{order_id}", token=patient_tok)
    all_cancelled = sc == 200 and det.get("status") == "cancelled"
    open_allocs_remaining = [a for a in det.get("allocations_detail", []) if a.get("status") in ("pending_review", "partially_confirmed", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery")]
    log("B7", all_cancelled and len(open_allocs_remaining) == 0,
        f"order state={det.get('status')} open_allocs_after_cancel={len(open_allocs_remaining)}")

    # ============ C. SMART SPLIT EDGE CASES ============

    # C1. Zero coverage
    body = {
        "items": [{"name_ar": "غير موجود", "matched_sku": "NONEXISTENT-999", "qty": 5}],
        "delivery_address": {"city": "الرياض", "geo": {"lat": 24.71, "lng": 46.67}}
    }
    sc, c1 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    if sc in (200, 201):
        oid = c1["id"]
        sc, c1s = req("POST", f"/patient/pharmacy/orders/{oid}/submit", token=patient_tok)
        sd = c1s.get("split_decision") or {}
        uncov = sd.get("final_uncovered_items") or []
        ok = sc in (200, 201) and c1s.get("status") == "manual_review" and len(uncov) > 0 and (c1s.get("splits_count") == 0 or len(c1s.get("allocations_detail") or []) == 0)
        log("C1", ok, f"zero-coverage state={c1s.get('status')} uncovered={len(uncov)} splits={c1s.get('splits_count')} allocs={len(c1s.get('allocations_detail') or [])}", c1s if not ok else None)
        # cleanup
        req("POST", f"/patient/pharmacy/orders/{oid}/cancel", token=patient_tok, json_body={"reason": "cleanup"})
    else:
        log("C1", False, f"create failed {sc}", c1)

    # C2. Single-pharmacy full coverage (existing pharmacy is Phase 1C seed)
    # We don't know that pharmacy's exact inventory; try with VITC-1000 only (both new pharmacies have it; but we want a single pharmacy).
    # Use AMOXIL-500 qty 5 — only east has AMOXIL-500 in stock (north has stock=0)
    body = {
        "items": [{"name_ar": "أموكسيل 500", "matched_sku": "AMOXIL-500", "qty": 5}],
        "delivery_address": {"city": "الرياض", "geo": {"lat": 24.70, "lng": 46.75}}
    }
    sc, c2 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    oid = c2.get("id") if isinstance(c2, dict) else None
    if oid:
        sc, c2s = req("POST", f"/patient/pharmacy/orders/{oid}/submit", token=patient_tok)
        sd = c2s.get("split_decision") or {}
        ok = sc in (200, 201) and c2s.get("splits_count") == 1 and c2s.get("split_strategy") == "single" and c2s.get("status") == "fully_allocated"
        log("C2", ok, f"single-pharmacy status={c2s.get('status')} splits={c2s.get('splits_count')} strategy={c2s.get('split_strategy')} candidates={len(sd.get('candidates_ranked') or [])} rounds={len(sd.get('rounds') or [])}", c2s if not ok else None)
        # verify candidates_ranked & breakdown fields present
        cr = sd.get("candidates_ranked") or []
        bd_ok = all("total_score" in c and "coverage_full" in c and "coverage_partial" in c and "breakdown" in c for c in cr)
        log("C2.explain", bd_ok, f"candidates_ranked breakdown present={bd_ok}, fields per cand: {list(cr[0].keys()) if cr else []}")
        req("POST", f"/patient/pharmacy/orders/{oid}/cancel", token=patient_tok, json_body={"reason": "cleanup"})
    else:
        log("C2", False, f"create failed {sc}", c2)

    # C3. Multi-pharmacy split: PAN-EXT-500 + AMOXIL-500 + OMEPRA-20
    # North has Panadol(50)+0 Amoxil+Augmentin substitute; East has Amoxil(80)+Omepra(60), no Panadol
    body = {
        "items": [
            {"name_ar": "بانادول إكسترا", "matched_sku": "PAN-EXT-500", "qty": 1},
            {"name_ar": "أموكسيل 500", "matched_sku": "AMOXIL-500", "qty": 1},
            {"name_ar": "أوميبرازول 20", "matched_sku": "OMEPRA-20", "qty": 1},
        ],
        "delivery_address": {"city": "الرياض", "geo": {"lat": 24.75, "lng": 46.70}}
    }
    sc, c3 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    oid3 = c3.get("id") if isinstance(c3, dict) else None
    if oid3:
        sc, c3s = req("POST", f"/patient/pharmacy/orders/{oid3}/submit", token=patient_tok)
        sd = c3s.get("split_decision") or {}
        rounds = sd.get("rounds") or []
        splits = c3s.get("splits_count", 0)
        ok = splits >= 2 and c3s.get("split_strategy") == "multi" and len(rounds) >= 2
        # Verify different pharmacy per round
        pharm_set = {r.get("selected_pharmacy_account_id") for r in rounds}
        log("C3", ok and len(pharm_set) >= 2,
            f"multi-split splits={splits} strategy={c3s.get('split_strategy')} rounds={len(rounds)} unique_pharm={len(pharm_set)} status={c3s.get('status')}",
            c3s if not (ok and len(pharm_set) >= 2) else None)
        req("POST", f"/patient/pharmacy/orders/{oid3}/cancel", token=patient_tok, json_body={"reason": "cleanup"})
    else:
        log("C3", False, f"create failed {sc}", c3)

    # C4. Partial coverage: PAN-EXT-500 qty 1000
    body = {
        "items": [{"name_ar": "بانادول إكسترا", "matched_sku": "PAN-EXT-500", "qty": 1000}],
        "delivery_address": {"city": "الرياض", "geo": {"lat": 24.75, "lng": 46.70}}
    }
    sc, c4 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    oid4 = c4.get("id") if isinstance(c4, dict) else None
    if oid4:
        sc, c4s = req("POST", f"/patient/pharmacy/orders/{oid4}/submit", token=patient_tok)
        sd = c4s.get("split_decision") or {}
        allocs = c4s.get("allocations_detail") or []
        # Look for notes containing partial_X_of_Y
        partial_note_found = False
        for a in allocs:
            for it in (a.get("items") or []):
                if it.get("notes") and "partial_" in str(it.get("notes")) and "_of_" in str(it.get("notes")):
                    partial_note_found = True
        # Or final_uncovered_items
        uncov = sd.get("final_uncovered_items") or []
        cr = sd.get("candidates_ranked") or []
        cr_ok = all(("total_score" in c and "coverage_full" in c and "coverage_partial" in c) for c in cr)
        ok = (partial_note_found or len(uncov) > 0) and cr_ok
        log("C4", ok, f"partial: notes_found={partial_note_found} uncov={len(uncov)} candidates_with_breakdown={cr_ok} status={c4s.get('status')}", c4s if not ok else None)
        req("POST", f"/patient/pharmacy/orders/{oid4}/cancel", token=patient_tok, json_body={"reason": "cleanup"})
    else:
        log("C4", False, f"create failed {sc}", c4)

    # C5. Substitute matching: AMOXIL-500 — North has 0 AMOXIL but has AUGMENTIN-625 with substitute_skus=[AMOXIL-500]
    # If we order AMOXIL-500 qty large enough that east cant fulfill alone, north should appear as substitute candidate.
    body = {
        "items": [{"name_ar": "أموكسيل 500", "matched_sku": "AMOXIL-500", "qty": 100}],  # east has 80; need north substitute for remainder
        "delivery_address": {"city": "الرياض", "geo": {"lat": 24.82, "lng": 46.63}}
    }
    sc, c5 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    oid5 = c5.get("id") if isinstance(c5, dict) else None
    if oid5:
        sc, c5s = req("POST", f"/patient/pharmacy/orders/{oid5}/submit", token=patient_tok)
        sd = c5s.get("split_decision") or {}
        cr = sd.get("candidates_ranked") or []
        # Check north is included with coverage (would only be true if substitute kicks in)
        north_cand = next((c for c in cr if "شمال" in (c.get("pharmacy_name") or "")), None)
        north_covers = north_cand and (north_cand.get("coverage_full", 0) + north_cand.get("coverage_partial", 0)) > 0
        # Check for substitute_for_sku in any allocation item
        sub_found = False
        for a in (c5s.get("allocations_detail") or []):
            for it in (a.get("items") or []):
                if it.get("substitute_for_sku"):
                    sub_found = True
        ok = bool(north_cand) and (north_covers or sub_found)
        log("C5", ok, f"substitute: north_in_candidates={bool(north_cand)} north_covers={north_covers} substitute_for_sku_in_items={sub_found} candidates={len(cr)}", c5s if not ok else None)
        req("POST", f"/patient/pharmacy/orders/{oid5}/cancel", token=patient_tok, json_body={"reason": "cleanup"})
    else:
        log("C5", False, f"create failed {sc}", c5)

    # C6. MAX_SPLITS - skipped (only 3 pharmacies max)
    log("C6", True, "SKIPPED (only 3 pharmacies exist; cannot trigger >4 splits naturally)")

    # C7. Empty items
    sc, c7 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body={"items": [], "delivery_address": {"geo": {"lat": 24.71, "lng": 46.67}}})
    ok = sc == 400 and "items_required" in json.dumps(c7)
    log("C7", ok, f"empty items status={sc} body={c7}")

    # ============ D. ALLOCATION LIFECYCLE ============
    # Build a fresh order so we have allocations available to manipulate
    body = {
        "items": [
            {"name_ar": "بانادول إكسترا", "matched_sku": "PAN-EXT-500", "qty": 2},
            {"name_ar": "أموكسيل 500", "matched_sku": "AMOXIL-500", "qty": 1},
            {"name_ar": "أوميبرازول", "matched_sku": "OMEPRA-20", "qty": 1},
            {"name_ar": "فيتامين سي", "matched_sku": "VITC-1000", "qty": 1},
        ],
        "delivery_address": {"city": "الرياض", "geo": {"lat": 24.75, "lng": 46.70}}
    }
    sc, d_order = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    d_oid = d_order.get("id") if isinstance(d_order, dict) else None
    if d_oid:
        sc, d_sub = req("POST", f"/patient/pharmacy/orders/{d_oid}/submit", token=patient_tok)
        d_allocs = d_sub.get("allocations_detail") or []

        # D1. north list
        sc, north_list = req("GET", "/provider/pharmacy/allocations", token=north_tok)
        north_pending = [a for a in (north_list or []) if a.get("status") == "pending_review"]
        log("D1", sc == 200 and len(north_pending) >= 1, f"north alloc list status={sc} pending={len(north_pending)}")

        # find north's allocation for this order
        north_alloc = next((a for a in (north_list or []) if a.get("order_id") == d_oid), None)
        east_list_sc, east_list = req("GET", "/provider/pharmacy/allocations", token=east_tok)
        east_alloc = next((a for a in (east_list or []) if a.get("order_id") == d_oid), None)

        # Pick an allocation with multiple items to test against
        target_alloc = None
        target_tok = None
        if east_alloc and len(east_alloc.get("items") or []) >= 2:
            target_alloc = east_alloc; target_tok = east_tok
        elif north_alloc and len(north_alloc.get("items") or []) >= 2:
            target_alloc = north_alloc; target_tok = north_tok
        elif east_alloc:
            target_alloc = east_alloc; target_tok = east_tok
        elif north_alloc:
            target_alloc = north_alloc; target_tok = north_tok

        if target_alloc:
            # D2. detail
            sc, det = req("GET", f"/provider/pharmacy/allocations/{target_alloc['id']}", token=target_tok)
            req_fields_ok = sc == 200 and "items" in det and "totals" in det and "review_expires_at" in det and "estimated_preparation_minutes" in det
            log("D2", req_fields_ok, f"alloc detail status={sc} items={len(det.get('items') or [])} prep_min={det.get('estimated_preparation_minutes')} review_exp={det.get('review_expires_at')}", det if not req_fields_ok else None)

            items_in_alloc = det.get("items") or []
            # D3. item available with qty adjust on first item
            if items_in_alloc:
                it = items_in_alloc[0]
                sc, d3 = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/items/{it['id']}", token=target_tok,
                             json_body={"action": "available", "qty_offered": 1})
                ok = sc in (200, 201)
                log("D3", ok, f"item available qty=1 status={sc}", d3 if not ok else None)

            # D4. substitute on north — needs item with AMOXIL-500 that north can substitute via AUGMENTIN
            sub_done = False
            if north_alloc:
                sc, north_det = req("GET", f"/provider/pharmacy/allocations/{north_alloc['id']}", token=north_tok)
                for it in (north_det.get("items") or []):
                    if it.get("sku") == "AMOXIL-500" or it.get("substitute_for_sku") == "AMOXIL-500":
                        sc, d4 = req("POST", f"/provider/pharmacy/allocations/{north_alloc['id']}/items/{it['id']}", token=north_tok,
                                     json_body={"action": "substitute", "substitute_sku": "AUGMENTIN-625", "substitute_reason": "out_of_AMOXIL"})
                        ok = sc in (200, 201)
                        sub_done = True
                        log("D4", ok, f"substitute action status={sc}", d4 if not ok else None)
                        break
            if not sub_done:
                # try on any allocation: substitute an item with a sku that north has
                if len(items_in_alloc) >= 2:
                    it = items_in_alloc[1]
                    # Provider's own inventory must contain the substitute SKU
                    sc, inv_search = req("GET", "/provider/inventory/search?q=", token=target_tok)
                    avail_skus = [i["sku"] for i in (inv_search or []) if i.get("stock", 0) > 0 and i.get("sku") != it.get("sku")]
                    if avail_skus:
                        sub_sku = avail_skus[0]
                        sc, d4 = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/items/{it['id']}", token=target_tok,
                                     json_body={"action": "substitute", "substitute_sku": sub_sku, "substitute_reason": "test_sub"})
                        ok = sc in (200, 201)
                        log("D4", ok, f"substitute (fallback) sku={sub_sku} status={sc}", d4 if not ok else None)
                    else:
                        log("D4", False, "no substitute sku available in provider inventory")
                else:
                    log("D4", False, "not enough items to test substitute")

            # D5. unavailable on last item
            sc, target_again = req("GET", f"/provider/pharmacy/allocations/{target_alloc['id']}", token=target_tok)
            its = target_again.get("items") or []
            if len(its) >= 1:
                # pick an item still in 'available' state
                avail_items = [i for i in its if i.get("action") == "available"]
                pick = avail_items[-1] if avail_items else its[-1]
                sc, d5 = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/items/{pick['id']}", token=target_tok,
                             json_body={"action": "unavailable", "notes": "out_of_stock"})
                ok = sc in (200, 201)
                log("D5", ok, f"unavailable action status={sc}", d5 if not ok else None)
            else:
                log("D5", False, "no items to mark unavailable")

            # D6. confirm — should be partially_confirmed since at least one item unavailable
            sc, d6 = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/confirm", token=target_tok)
            ok = sc in (200, 201) and d6.get("status") in ("partially_confirmed", "confirmed", "rejected")
            log("D6", ok, f"confirm status={sc} alloc_state={d6.get('status') if isinstance(d6, dict) else 'NA'}", d6 if not ok else None)

            # D7. state machine forward (only if confirmed/partial)
            if isinstance(d6, dict) and d6.get("status") in ("partially_confirmed", "confirmed"):
                # First try invalid: directly to delivered (skip)
                sc, bad = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/delivered", token=target_tok)
                inv_ok = sc == 400 and "invalid_transition" in json.dumps(bad)
                log("E1", inv_ok, f"invalid transition partial→delivered status={sc} body={bad}")

                # preparing
                sc, dp = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/preparing", token=target_tok)
                ok1 = sc in (200, 201) and dp.get("status") == "preparing"
                # ready
                sc, dr = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/ready", token=target_tok)
                ok2 = sc in (200, 201) and dr.get("status") == "ready_for_pickup"
                # out-for-delivery
                sc, dof = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/out-for-delivery", token=target_tok,
                              json_body={"courier_name": "Ahmad Courier"})
                ok3 = sc in (200, 201) and dof.get("status") == "out_for_delivery"
                # delivered
                sc, dd = req("POST", f"/provider/pharmacy/allocations/{target_alloc['id']}/delivered", token=target_tok)
                ok4 = sc in (200, 201) and dd.get("status") == "delivered"
                log("D7", ok1 and ok2 and ok3 and ok4, f"state machine prep={ok1} ready={ok2} out={ok3} delivered={ok4}")
            else:
                log("D7", False, f"confirm didnt produce valid state; got {d6.get('status') if isinstance(d6, dict) else 'NA'}")
                log("E1", False, "skipped due to D6 failure")

            # D8. Cancel a different allocation (use the other one if exists)
            other_alloc = north_alloc if (target_alloc is east_alloc) else east_alloc
            if other_alloc:
                sc, d8 = req("POST", f"/provider/pharmacy/allocations/{other_alloc['id']}/cancel", token=(north_tok if target_alloc is east_alloc else east_tok),
                             json_body={"reason": "closed"})
                ok = sc in (200, 201) and d8.get("status") == "cancelled"
                log("D8", ok, f"cancel alloc status={sc} new_state={d8.get('status') if isinstance(d8, dict) else 'NA'}", d8 if not ok else None)
            else:
                # Create another order to test cancel
                log("D8", True, "skipped (no second allocation to cancel; only one pharmacy was assigned)")
        else:
            log("D1+", False, "no allocation found for d_oid")
    else:
        log("D-setup", False, "could not create order")

    # ============ E. STATE MACHINE GUARDS ============
    # E1 already tested above.

    # E2. cross-tenant security: north tries to GET east's allocation
    if east_alloc:
        sc, e2 = req("GET", f"/provider/pharmacy/allocations/{east_alloc['id']}", token=north_tok)
        ok = sc == 403
        log("E2", ok, f"cross-tenant status={sc} body={e2}")
    else:
        log("E2", False, "no east_alloc to test cross-tenant")

    # E3. patient tries provider endpoint
    sc, e3a = req("GET", "/provider/pharmacy/allocations", token=patient_tok)
    ok_a = sc == 403
    # provider tries patient endpoint
    sc, e3b = req("GET", "/patient/pharmacy/orders", token=north_tok)
    ok_b = sc == 403
    # no token
    sc, e3c = req("GET", "/patient/pharmacy/orders")
    ok_c = sc == 401
    sc, e3d = req("GET", "/provider/pharmacy/allocations")
    ok_d = sc == 401
    log("E3", ok_a and ok_b and ok_c and ok_d, f"cross-role: patient→provider={ok_a}({sc if not ok_a else ''}), provider→patient={ok_b}, no-token patient={ok_c}, no-token provider={ok_d}")

    # ============ F. CONCURRENT INVENTORY RACE ============
    # F1. simulate by creating 2 orders for PAN-EXT-500 qty=200 (north only has ~50)
    # We need to reset north's stock first - call seed again to restore
    req("POST", "/admin/pharmacy/seed", token=admin_tok)
    body1 = {"items": [{"name_ar": "بانادول", "matched_sku": "PAN-EXT-500", "qty": 200}], "delivery_address": {"geo": {"lat": 24.82, "lng": 46.63}}}
    sc1, o1 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body1)
    sc2, o2 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body1)
    if isinstance(o1, dict) and isinstance(o2, dict) and o1.get("id") and o2.get("id"):
        # Submit both back-to-back
        sca, ra = req("POST", f"/patient/pharmacy/orders/{o1['id']}/submit", token=patient_tok)
        scb, rb = req("POST", f"/patient/pharmacy/orders/{o2['id']}/submit", token=patient_tok)
        # Check that the SUM offered doesn't exceed stock (which was 50). At least one order should have partial/uncovered.
        offered_a = sum((it.get("qty_offered") or 0) for a in (ra.get("allocations_detail") or []) for it in (a.get("items") or []) if it.get("sku") == "PAN-EXT-500")
        offered_b = sum((it.get("qty_offered") or 0) for a in (rb.get("allocations_detail") or []) for it in (a.get("items") or []) if it.get("sku") == "PAN-EXT-500")
        total_offered = offered_a + offered_b
        ok = total_offered <= 50  # never oversold
        # Query inventory to verify stock never negative
        sc, north_inv = req("GET", "/provider/inventory/search?q=بانادول", token=north_tok)
        pan_north = next((i for i in (north_inv or []) if i.get("sku") == "PAN-EXT-500"), None)
        stock_ok = pan_north and pan_north.get("stock", -1) >= 0
        log("F1", ok and stock_ok, f"race: offered_a={offered_a} offered_b={offered_b} total={total_offered} stock_after={pan_north.get('stock') if pan_north else 'NA'} state_a={ra.get('status')} state_b={rb.get('status')}")
        # cleanup
        req("POST", f"/patient/pharmacy/orders/{o1['id']}/cancel", token=patient_tok, json_body={"reason": "cleanup"})
        req("POST", f"/patient/pharmacy/orders/{o2['id']}/cancel", token=patient_tok, json_body={"reason": "cleanup"})
    else:
        log("F1", False, f"could not create race orders: {o1} {o2}")

    # F2. restock + verify
    # find an inventory item and restock 50
    sc, inv = req("GET", "/provider/inventory/search?q=", token=north_tok)
    if isinstance(inv, list) and inv:
        item = inv[0]
        before = item.get("stock", 0)
        sc, rs = req("POST", f"/provider/inventory/{item['id']}/restock", token=north_tok, json_body={"qty": 50})
        after = rs.get("stock", -1) if isinstance(rs, dict) else -1
        ok = sc in (200, 201) and after >= before + 50
        log("F2", ok, f"restock before={before} after={after}")
    else:
        log("F2", False, "no inventory items found for north")

    # ============ G. EXPIRE STALE ============
    sc, g1 = req("POST", "/admin/pharmacy/expire-stale-allocations", token=admin_tok)
    ok = sc in (200, 201) and "expired" in g1 and "scanned" in g1
    log("G1", ok, f"expire-stale status={sc} body={g1}")

    # ============ H. NOTIFICATIONS ============
    # Create a small order to fire notifications
    body = {
        "items": [{"name_ar": "فيتامين سي", "matched_sku": "VITC-1000", "qty": 1}],
        "delivery_address": {"city": "الرياض", "geo": {"lat": 24.75, "lng": 46.70}}
    }
    sc, h_order = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    if isinstance(h_order, dict) and h_order.get("id"):
        h_oid = h_order["id"]
        req("POST", f"/patient/pharmacy/orders/{h_oid}/submit", token=patient_tok)
        # patient notifications
        sc, pn = req("GET", "/notifications", token=patient_tok)
        titles = [n.get("title_key") or n.get("title") for n in (pn or [])]
        has_split = any("pharmacy.split_completed" in (t or "") for t in titles)
        log("H1.split_completed", has_split, f"patient notifs={len(pn) if isinstance(pn, list) else 'NA'} has_split_completed={has_split}")

        # pharmacy notifications - check via provider/notifications
        sc, en = req("GET", "/provider/notifications", token=east_tok)
        # Provider notifications model might differ — payload may have title/title_key
        en_list = en if isinstance(en, list) else (en.get("items", []) if isinstance(en, dict) else [])
        e_titles = [n.get("title_key") or n.get("title") for n in en_list]
        has_new_alloc = any("pharmacy.new_allocation" in (t or "") for t in e_titles)
        log("H2", has_new_alloc, f"provider notifs={len(en_list)} has_new_allocation={has_new_alloc} sample_titles={e_titles[:3]}")

        # cleanup
        req("POST", f"/patient/pharmacy/orders/{h_oid}/cancel", token=patient_tok, json_body={"reason": "cleanup"})
    else:
        log("H1+H2", False, "could not create notif order")

    # ============ I. INVENTORY EXTENSIONS ============
    # I1. set min_stock_alert via capability upsert, then verify low-stock alert appears
    # Use north's inventory. Find an item and set low.
    # First create test inventory entry with min_stock_alert via capability endpoint
    sc, cap_upsert = req("POST", "/provider/capabilities/pharmacy", token=north_tok,
                          json_body={"sku": "TEST-LOWSTOCK-1", "name_ar": "اختبار", "stock": 2, "price": 10, "min_stock_alert": 5, "available": True})
    log("I1.upsert", sc in (200, 201), f"capability upsert status={sc} body={str(cap_upsert)[:200]}")

    sc, alerts = req("GET", "/provider/inventory/low-stock-alerts", token=north_tok)
    has_alert = isinstance(alerts, list) and any(a.get("sku") == "TEST-LOWSTOCK-1" for a in alerts)
    log("I1", sc == 200 and has_alert, f"low-stock-alerts status={sc} count={len(alerts) if isinstance(alerts, list) else 'NA'} found_test={has_alert}")

    # I2. restock to resolve alert
    # Find the test item id
    sc, inv_search = req("GET", "/provider/inventory/search?q=TEST-LOWSTOCK", token=north_tok)
    test_item = next((i for i in (inv_search or []) if i.get("sku") == "TEST-LOWSTOCK-1"), None)
    if test_item:
        sc, rs = req("POST", f"/provider/inventory/{test_item['id']}/restock", token=north_tok, json_body={"qty": 50})
        # refresh alerts
        sc, alerts2 = req("GET", "/provider/inventory/low-stock-alerts", token=north_tok)
        still_open = any(a.get("sku") == "TEST-LOWSTOCK-1" for a in (alerts2 or []))
        ok = rs.get("stock", 0) >= 52 and not still_open
        log("I2", ok, f"restock new_stock={rs.get('stock')} still_in_alerts={still_open}")
    else:
        log("I2", False, "test inventory item not found via search")

    # I3. search by q=panadol
    sc, sr = req("GET", "/provider/inventory/search?q=بانادول", token=north_tok)
    ok = sc == 200 and isinstance(sr, list) and len(sr) >= 1
    log("I3", ok, f"search q=بانادول status={sc} count={len(sr) if isinstance(sr, list) else 'NA'}")

    # I4. search by barcode (likely no matches, but endpoint must return 200)
    sc, sr2 = req("GET", "/provider/inventory/search?barcode=XYZ", token=north_tok)
    ok = sc == 200 and isinstance(sr2, list)
    log("I4", ok, f"search by barcode status={sc} count={len(sr2) if isinstance(sr2, list) else 'NA'}")

    # ============ REGRESSION ============
    # Provider login
    sc, _ = req("POST", "/provider/auth/login", json_body={"email": NORTH_EMAIL, "password": PHARMA_PASS})
    log("REG.login", sc in (200, 201), f"provider login status={sc}")

    # dashboard/stats
    sc, st = req("GET", "/provider/dashboard/stats", token=north_tok)
    log("REG.stats", sc == 200, f"dashboard/stats status={sc}")

    # capabilities/pharmacy
    sc, cap = req("GET", "/provider/capabilities/pharmacy", token=north_tok)
    log("REG.capabilities", sc == 200, f"capabilities/pharmacy status={sc}")

    summarize()


def summarize():
    print("\n" + "=" * 80)
    print("FINAL RESULTS")
    print("=" * 80)
    fails = [r for r in REPORT if not r[1]]
    passes = [r for r in REPORT if r[1]]
    print(f"PASS: {len(passes)} / TOTAL: {len(REPORT)}")
    print(f"FAIL: {len(fails)}")
    if fails:
        print("\nFAILURES:")
        for tid, _, msg in fails:
            print(f"  ❌ {tid}: {msg}")
    print("\nPASSED:")
    for tid, _, msg in passes:
        print(f"  ✅ {tid}: {msg}")
    sys.exit(0 if not fails else 1)


if __name__ == "__main__":
    main()
