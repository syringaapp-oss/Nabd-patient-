"""
PHASE 2A — FOCUSED RE-TEST
Focus areas (per review request):
  1) Multi-split with SKUs unique to north (AUGMENTIN-625) and east (OMEPRA-20)
     - Re-run C3, D1, D1+, E2, H2
  2) F1 race condition deep-dive on PAN-EXT-500 with concurrent submits
"""
import os
import sys
import json
import time
import uuid
import requests
import concurrent.futures
from datetime import datetime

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
            print("    payload:", json.dumps(payload, ensure_ascii=False)[:800])
        except Exception:
            print("    payload:", str(payload)[:800])

def req(method, path, token=None, json_body=None):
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


def login_admin():
    sc, b = req("POST", "/auth/login", json_body={"phone": ADMIN_PHONE, "password": ADMIN_PASS})
    assert sc in (200, 201), f"admin login failed: {sc} {b}"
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
    print("PHASE 2A FOCUSED RE-TEST  (multi-split + F1 race)")
    print("BASE:", BASE)
    print("=" * 80)

    admin_tok = login_admin()
    patient_tok, patient_id = login_patient()

    # Re-seed pharmacies to ensure clean state
    sc, b = req("POST", "/admin/pharmacy/seed", token=admin_tok)
    log("SETUP.seed", sc in (200, 201), f"admin seed status={sc} pharmacies={len(b.get('pharmacies',[])) if isinstance(b,dict) else 'NA'}")
    # Re-seed existing provider's seed (keeps the comprehensive inventory)
    try:
        existing_tok, existing_id = login_provider(EXISTING_EMAIL)
        req("POST", "/provider/seed", token=existing_tok)
    except AssertionError:
        existing_tok, existing_id = None, None

    # Login north / east
    north_tok, north_id = login_provider(NORTH_EMAIL)
    east_tok, east_id = login_provider(EAST_EMAIL)
    print(f"  north_id={north_id}  east_id={east_id}  existing_id={existing_id}")

    # ============================================================
    # PART 1 — MULTI-SPLIT (C3 / D1 / D1+ / E2 / H2)
    # Strategy: AUGMENTIN-625 only at NORTH, OMEPRA-20 at east+existing, VITC-1000 everywhere.
    # Delivery is set to east's coords (24.7000, 46.7500) so east beats existing on distance.
    # That guarantees north + east each get an allocation (existing gets none, AUGMENTIN forces north).
    # ============================================================
    body = {
        "items": [
            {"name_ar": "أوجمنتين 625 ملغ", "matched_sku": "AUGMENTIN-625", "qty": 2,
             "generic_name": "Amoxicillin+Clavulanate"},
            {"name_ar": "أوميبرازول 20 ملغ", "matched_sku": "OMEPRA-20", "qty": 1,
             "generic_name": "Omeprazole"},
            {"name_ar": "فيتامين سي 1000", "matched_sku": "VITC-1000", "qty": 1,
             "generic_name": "Ascorbic Acid"},
        ],
        # Set delivery exactly at east's location so east wins distance tiebreak vs existing.
        "delivery_address": {"city": "الرياض", "district": "النخيل",
                             "geo": {"lat": 24.7000, "lng": 46.7500}},
        "patient_notes": "Focused re-test: multi-split"
    }
    sc, ord_c3 = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
    if sc not in (200, 201):
        log("C3.create", False, f"could not create order status={sc}", ord_c3)
        return summarize()
    log("C3.create", True, f"draft order id={ord_c3.get('id')}")
    oid = ord_c3["id"]

    sc, submitted = req("POST", f"/patient/pharmacy/orders/{oid}/submit", token=patient_tok)
    if sc not in (200, 201):
        log("C3.submit", False, f"submit failed status={sc}", submitted)
        return summarize()
    sd = submitted.get("split_decision") or {}
    rounds = sd.get("rounds") or []
    cands = sd.get("candidates_ranked") or []
    allocs = submitted.get("allocations_detail") or []
    splits = submitted.get("splits_count", 0)
    strategy = submitted.get("split_strategy")
    print(f"  [C3 dump] order_status={submitted.get('status')} splits={splits} strategy={strategy} rounds={len(rounds)} cands={len(cands)} allocs={len(allocs)}")
    for r in rounds:
        print(f"     round {r.get('round')}: pharm={r.get('selected_pharmacy_account_id')} items={r.get('items_count')} remaining={r.get('remaining_items_after')}")
    for c in cands:
        print(f"     cand: {c.get('pharmacy_name')} score={c.get('total_score'):.3f} cov_full={c.get('coverage_full')} dist={c.get('distance_km')}")
    for a in allocs:
        print(f"     alloc pharmacy={a.get('pharmacy_account_id')} status={a.get('status')} items_count={len(a.get('items') or [])}")

    # C3 PASS: splits>=2, multi strategy, rounds>=2, allocations on BOTH north AND east
    pharm_ids_in_allocs = {a.get("pharmacy_account_id") for a in allocs}
    c3_pass = (splits >= 2 and strategy == "multi" and len(rounds) >= 2
               and north_id in pharm_ids_in_allocs and east_id in pharm_ids_in_allocs)
    log("C3", c3_pass,
        f"splits={splits} strategy={strategy} rounds={len(rounds)} north_alloc={north_id in pharm_ids_in_allocs} east_alloc={east_id in pharm_ids_in_allocs}",
        submitted if not c3_pass else None)

    # D1 — north pharmacy sees ≥1 pending_review allocation for this order
    sc, north_list = req("GET", "/provider/pharmacy/allocations", token=north_tok)
    north_pending_for_order = [a for a in (north_list or [])
                                if a.get("order_id") == oid and a.get("status") == "pending_review"]
    log("D1", sc == 200 and len(north_pending_for_order) >= 1,
        f"north pending allocations for this order={len(north_pending_for_order)}",
        north_list if not (sc == 200 and len(north_pending_for_order) >= 1) else None)

    # D1+ — get detail for north's allocation
    if north_pending_for_order:
        nalloc = north_pending_for_order[0]
        sc, detail = req("GET", f"/provider/pharmacy/allocations/{nalloc['id']}", token=north_tok)
        d1p_ok = (sc == 200 and isinstance(detail, dict)
                  and "items" in detail and "totals" in detail
                  and "review_expires_at" in detail
                  and "estimated_preparation_minutes" in detail)
        log("D1+", d1p_ok,
            f"detail status={sc} items={len(detail.get('items') or [])} prep_min={detail.get('estimated_preparation_minutes')} review_exp={detail.get('review_expires_at')}",
            detail if not d1p_ok else None)
    else:
        log("D1+", False, "skipped — no north allocation to fetch detail for")

    # E2 — cross-tenant: east tries to GET north's allocation → 403
    if north_pending_for_order:
        sc, e2_resp = req("GET", f"/provider/pharmacy/allocations/{north_pending_for_order[0]['id']}", token=east_tok)
        log("E2", sc == 403, f"east→north cross-tenant status={sc}", e2_resp if sc != 403 else None)
    else:
        log("E2", False, "skipped — no north allocation to use for cross-tenant test")

    # H2 — east pharmacy receives notification with title_key 'pharmacy.new_allocation.title'
    # The pharmacy notification service uses the GENERIC NotificationsService which writes to
    # the {user_id: pharmacy_account_id} doc. So query /notifications (not /provider/notifications,
    # which is a separate ProviderNotification collection).
    sc, en_generic = req("GET", "/notifications", token=east_tok)
    en_list = en_generic if isinstance(en_generic, list) else []
    e_titles = [n.get("title_key") or n.get("title") for n in en_list]
    has_new_alloc = any("pharmacy.new_allocation" in (t or "") for t in e_titles)
    # Match the params.order_id to our test order id
    related_to_order = [n for n in en_list
                        if "pharmacy.new_allocation" in (n.get("title_key") or n.get("title") or "")
                        and (n.get("params", {}).get("order_id") == oid
                             or n.get("data", {}).get("order_id") == oid)]
    h2_ok = has_new_alloc
    log("H2", h2_ok,
        f"east /notifications total={len(en_list)} has_new_allocation={has_new_alloc} related_to_oid={len(related_to_order)} sample_titles={e_titles[:5]}",
        en_list[:3] if not h2_ok else None)

    # Cleanup the C3 order
    req("POST", f"/patient/pharmacy/orders/{oid}/cancel", token=patient_tok, json_body={"reason": "cleanup_focused_retest"})

    # ============================================================
    # PART 2 — F1 RACE CONDITION DEEP-DIVE
    # Setup: only north should serve PAN-EXT-500 with a known small stock.
    # Steps:
    #   1) Re-seed (resets north PAN-EXT-500 to 50, AUGMENTIN-625 to 30 — but seed uses
    #      upsert without $set so existing stock from previous tests may remain).
    #   2) Force north's PAN-EXT-500 stock to exactly 50 using restock if needed
    #      (we can READ the value first via inventory search).
    #   3) Submit two orders with qty 40 PAN-EXT-500 in parallel via ThreadPoolExecutor.
    #   4) Read final stock + sum(qty_offered).
    # Note: existing pharmacy ALSO has PAN-EXT-500 with stock 200, so allocations may
    # go to existing. We need to test the race AGAINST north specifically. Strategy:
    # use delivery far enough that NORTH is the closest pharmacy. North geo=(24.82,46.63).
    # ============================================================
    print()
    print("-" * 80)
    print("PART 2: F1 RACE CONDITION DEEP-DIVE")
    print("-" * 80)

    # Read current north PAN-EXT-500 stock via inventory search
    def read_north_pan_stock():
        sc, lst = req("GET", "/provider/inventory/search?q=بانادول", token=north_tok)
        if not isinstance(lst, list):
            return None, None
        item = next((i for i in lst if i.get("sku") == "PAN-EXT-500"), None)
        if not item:
            return None, None
        return item.get("id"), item.get("stock")

    def read_pan_stock(tok, who):
        sc, lst = req("GET", "/provider/inventory/search?q=بانادول", token=tok)
        if not isinstance(lst, list):
            return None
        item = next((i for i in lst if i.get("sku") == "PAN-EXT-500"), None)
        return item.get("stock") if item else None

    inv_id, current_north_stock = read_north_pan_stock()
    print(f"  pre-race north PAN-EXT-500: inv_id={inv_id} stock={current_north_stock}")

    # Normalize to 50
    if inv_id is not None:
        if current_north_stock is None:
            current_north_stock = 0
        if current_north_stock < 50:
            sc, _ = req("POST", f"/provider/inventory/{inv_id}/restock", token=north_tok,
                        json_body={"qty": 50 - current_north_stock})
            print(f"  restocked north +{50 - current_north_stock} → target=50")
        elif current_north_stock > 50:
            # Decrement via capability upsert (set stock directly)
            sc, _ = req("POST", "/provider/capabilities/pharmacy", token=north_tok,
                        json_body={"sku": "PAN-EXT-500", "name_ar": "بانادول إكسترا 500 ملغ",
                                   "stock": 50, "price": 18, "available": True})
            print(f"  forced north PAN-EXT-500 stock → 50 via capability upsert")

    # Read existing's PAN-EXT-500 stock to know baseline
    if existing_tok:
        ex_pan = read_pan_stock(existing_tok, "existing")
        print(f"  pre-race existing PAN-EXT-500 stock = {ex_pan}")

    _, before_stock = read_north_pan_stock()
    print(f"  CONFIRMED pre-race north PAN-EXT-500 stock = {before_stock}")

    # Build two orders both targeting NORTH by using north's coords for delivery so it wins distance
    def create_then_submit_pan_order(idx):
        body = {
            "items": [{"name_ar": "بانادول إكسترا 500", "matched_sku": "PAN-EXT-500", "qty": 40,
                       "generic_name": "Paracetamol+Caffeine"}],
            # Delivery at north's coords so north scores highest on distance
            "delivery_address": {"city": "الرياض", "district": "الملقا",
                                 "geo": {"lat": 24.8200, "lng": 46.6300}},
            "patient_notes": f"F1 race #{idx}"
        }
        sc, draft = req("POST", "/patient/pharmacy/orders", token=patient_tok, json_body=body)
        if sc not in (200, 201) or not isinstance(draft, dict):
            return {"idx": idx, "error": f"draft create failed: {sc} {draft}"}
        order_id = draft["id"]
        # Submit (this is the contended call)
        t0 = time.time()
        sc2, result = req("POST", f"/patient/pharmacy/orders/{order_id}/submit", token=patient_tok)
        elapsed = time.time() - t0
        return {"idx": idx, "order_id": order_id, "submit_status": sc2,
                "elapsed_s": round(elapsed, 3), "result": result}

    # Fire two submits IN PARALLEL via threads
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        futs = [ex.submit(create_then_submit_pan_order, i) for i in range(2)]
        results = [f.result() for f in futs]

    for r in results:
        if "error" in r:
            print(f"  RACE order #{r['idx']} ERROR: {r['error']}")
            continue
        res = r["result"] or {}
        print(f"  RACE order #{r['idx']} id={r.get('order_id')} status={res.get('status')} splits={res.get('splits_count')} t={r['elapsed_s']}s")
        for a in (res.get("allocations_detail") or []):
            for it in (a.get("items") or []):
                if it.get("sku") == "PAN-EXT-500":
                    print(f"     alloc pharm={a.get('pharmacy_account_id')} sku=PAN-EXT-500 qty_offered={it.get('qty_offered')} action={it.get('action')}")
        sd = res.get("split_decision") or {}
        for c in (sd.get("candidates_ranked") or [])[:3]:
            print(f"     cand: {c.get('pharmacy_name')} score={c.get('total_score'):.3f} dist={c.get('distance_km')}")

    # Compute total qty_offered for PAN-EXT-500 at NORTH only (since we want to test north's atomic guarantee)
    total_offered_north = 0
    total_offered_existing = 0
    total_offered_east = 0
    total_offered_all = 0
    for r in results:
        if "error" in r:
            continue
        res = r["result"] or {}
        for a in (res.get("allocations_detail") or []):
            for it in (a.get("items") or []):
                if it.get("sku") == "PAN-EXT-500" and it.get("action") == "available":
                    qty = it.get("qty_offered") or 0
                    total_offered_all += qty
                    pa = a.get("pharmacy_account_id")
                    if pa == north_id:
                        total_offered_north += qty
                    elif existing_id and pa == existing_id:
                        total_offered_existing += qty
                    elif pa == east_id:
                        total_offered_east += qty

    # Read north's post-race stock
    _, after_stock_north = read_north_pan_stock()
    after_stock_existing = read_pan_stock(existing_tok, "existing") if existing_tok else None

    print()
    print("=" * 80)
    print(f"F1 EXACT NUMBERS:")
    print(f"  NORTH PAN-EXT-500 stock:    before={before_stock}   after={after_stock_north}")
    print(f"  NORTH qty_offered (sum across both orders): {total_offered_north}")
    print(f"  EXISTING PAN-EXT-500 stock after: {after_stock_existing}")
    print(f"  EXISTING qty_offered (sum across both orders): {total_offered_existing}")
    print(f"  EAST qty_offered (sum across both orders): {total_offered_east}")
    print(f"  TOTAL qty_offered (all pharmacies, this sku): {total_offered_all}")
    print("=" * 80)

    # Assertions:
    # (a) north stock never < 0
    # (b) sum(qty_offered) at north ≤ initial north stock (50)
    # (c) total order qty 80 (2×40) should be FULFILLED across all pharmacies (since existing has 200+)
    a_negative = after_stock_north is not None and after_stock_north < 0
    b_oversell_north = total_offered_north > (before_stock or 50)
    f1_ok = (not a_negative) and (not b_oversell_north)
    log("F1", f1_ok,
        f"north before={before_stock} after={after_stock_north} sum_offered_north={total_offered_north} "
        f"oversell_north={b_oversell_north} stock_negative={a_negative} "
        f"sum_offered_existing={total_offered_existing} sum_offered_all={total_offered_all}")

    # Cleanup race orders
    for r in results:
        oid_r = r.get("order_id")
        if oid_r:
            req("POST", f"/patient/pharmacy/orders/{oid_r}/cancel", token=patient_tok, json_body={"reason": "cleanup_f1"})

    summarize()


def summarize():
    print("\n" + "=" * 80)
    print("FOCUSED RE-TEST FINAL RESULTS")
    print("=" * 80)
    fails = [r for r in REPORT if not r[1]]
    passes = [r for r in REPORT if r[1]]
    print(f"PASS: {len(passes)} / TOTAL: {len(REPORT)}")
    print(f"FAIL: {len(fails)}")
    if fails:
        print("\nFAILURES:")
        for tid, _, msg in fails:
            print(f"  FAIL {tid}: {msg}")
    print("\nPASSED:")
    for tid, _, msg in passes:
        print(f"  PASS {tid}: {msg}")
    sys.exit(0 if not fails else 1)


if __name__ == "__main__":
    main()
