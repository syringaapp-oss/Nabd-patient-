#!/usr/bin/env python3
"""
Phase 1B Provider App backend test suite.

Tests the new Provider Operational Layer (Dashboard, Requests engine, Notifications,
Schedule, Seed) against the FastAPI proxy at http://localhost:8001/api/v2/provider/*.

Phase 1A (auth/KYC/bank/admin approval) is already verified — only Phase 1B is tested
here.
"""
import re
import json
import subprocess
import sys
import time
import uuid

import requests

BASE = "http://localhost:8001/api/v2"
PASSED = []
FAILED = []
WARN = []


def ok(label, info=""):
    PASSED.append(label)
    print(f"✅ {label}" + (f" — {info}" if info else ""))


def fail(label, info=""):
    FAILED.append(label)
    print(f"❌ {label}" + (f" — {info}" if info else ""))


def warn(label, info=""):
    WARN.append(label)
    print(f"⚠️ {label}" + (f" — {info}" if info else ""))


def read_otp_from_logs(email: str, purpose: str = "email_verification", retries: int = 4):
    """Read the latest OTP code printed by the LOG_ONLY mailer adapter for the given email."""
    for _ in range(retries):
        try:
            out = subprocess.run(
                ["tail", "-n", "300", "/var/log/supervisor/nestjs.out.log"],
                capture_output=True,
                text=True,
                timeout=5,
            ).stdout
        except Exception:
            out = ""
        # Look for lines like: OTP for <email> purpose=<purpose> → 123456
        # or: OTP <email> ... <6-digit>
        pat = re.compile(rf"OTP[^\n]*{re.escape(email)}[^\n]*?(\d{{6}})")
        # Find latest match (iterate from bottom)
        codes = pat.findall(out)
        if codes:
            return codes[-1]
        # alternative: look for the email then any subsequent 6-digit code in same line
        for line in reversed(out.splitlines()):
            if email in line:
                m = re.search(r"(\d{6})", line)
                if m:
                    return m.group(1)
        time.sleep(1)
    return None


def post(path, json_body=None, token=None, expect=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.post(BASE + path, json=json_body or {}, headers=headers, timeout=15)
    return r


def get(path, token=None, params=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.get(BASE + path, headers=headers, params=params, timeout=15)
    return r


def register_provider(provider_type="doctor"):
    rand = uuid.uuid4().hex[:8]
    email = f"phase1b+{rand}@test.com"
    password = "Passw0rd!"
    r = post(
        "/provider/auth/register",
        {
            "email": email,
            "password": password,
            "confirm_password": password,
            "provider_type": provider_type,
        },
    )
    if r.status_code not in (200, 201):
        raise RuntimeError(f"register failed {r.status_code}: {r.text[:300]}")
    return email, password


def verify_provider(email):
    code = read_otp_from_logs(email)
    if not code:
        raise RuntimeError(f"could not extract OTP for {email}")
    r = post("/provider/auth/verify-email", {"email": email, "code": code})
    if r.status_code not in (200, 201):
        raise RuntimeError(f"verify-email failed {r.status_code}: {r.text[:300]}")
    return r.json()


def get_provider_token(provider_type="doctor"):
    email, _pw = register_provider(provider_type)
    body = verify_provider(email)
    token = body.get("token")
    assert token, f"no token in verify-email response: {body}"
    account = body.get("account") or {}
    return email, token, account.get("id")


def main():
    print(f"\n=== Phase 1B Provider Operational Layer — backend tests ===\nBASE={BASE}\n")

    # Step 1-3: Register + verify a fresh provider
    try:
        email, token, provider_id = get_provider_token("doctor")
        ok("Setup: register+verify-email provider", f"email={email}")
    except Exception as e:
        fail("Setup: register+verify-email provider", str(e))
        return summary()

    # ---- A. POST /provider/seed ----
    r = post("/provider/seed", token=token)
    if r.status_code in (200, 201):
        body = r.json()
        if body.get("seeded") is True and body.get("count") == 5 and isinstance(body.get("items"), list) and len(body["items"]) == 5:
            ok("A. POST /provider/seed", f"count={body.get('count')}")
        else:
            fail("A. POST /provider/seed", f"unexpected body: {body}")
    else:
        fail("A. POST /provider/seed", f"HTTP {r.status_code}: {r.text[:200]}")
        return summary()

    items = body["items"]
    types = sorted([it["type"] for it in items])
    expected_types = sorted(["pharmacy", "lab", "radiology", "doctor", "home_care"])
    if types == expected_types:
        ok("A.1 seed items contain 5 expected types", str(types))
    else:
        fail("A.1 seed items 5 types", f"got {types}")

    # Verify each item has fields
    all_have_fields = True
    for it in items:
        if it.get("status") != "pending":
            all_have_fields = False
            break
        if not it.get("payload"):
            all_have_fields = False
            break
        if not it.get("scheduled_at"):
            all_have_fields = False
            break
    if all_have_fields:
        ok("A.2 each seed item has status=pending + payload + scheduled_at")
    else:
        fail("A.2 each seed item fields", "missing required fields on at least one seed item")

    # build map type -> id
    by_type = {it["type"]: it["id"] for it in items}
    id_pharmacy = by_type["pharmacy"]
    id_lab = by_type["lab"]
    id_radiology = by_type["radiology"]

    # ---- B. dashboard/stats ----
    r = get("/provider/dashboard/stats", token=token)
    if r.status_code == 200:
        s = r.json()
        if s.get("today_requests") == 5 and s.get("pending_requests") == 5 and s.get("completed_today") == 0 and s.get("today_revenue") == 0:
            ok("B. GET /provider/dashboard/stats initial", json.dumps(s))
        else:
            fail("B. /dashboard/stats initial counts", f"got {s}")
    else:
        fail("B. /dashboard/stats", f"HTTP {r.status_code}: {r.text[:200]}")

    # ---- C. dashboard/recent ----
    r = get("/provider/dashboard/recent", token=token, params={"limit": 3})
    if r.status_code == 200:
        data = r.json()
        items_recent = data.get("items", [])
        if len(items_recent) == 3:
            ts = [it.get("createdAt") for it in items_recent]
            sorted_desc = ts == sorted(ts, reverse=True)
            if sorted_desc:
                ok("C. /dashboard/recent?limit=3 returns 3 sorted desc")
            else:
                warn("C. /dashboard/recent sorting", f"got order {ts}")
                ok("C. /dashboard/recent length=3")
        else:
            fail("C. /dashboard/recent length", f"got {len(items_recent)}")
    else:
        fail("C. /dashboard/recent", f"HTTP {r.status_code}: {r.text[:200]}")

    # ---- D. requests list ----
    r = get("/provider/requests", token=token)
    if r.status_code == 200:
        d = r.json()
        if d.get("total") == 5 and len(d.get("items", [])) == 5:
            ok("D. GET /provider/requests total=5")
        else:
            fail("D. GET /provider/requests", f"total={d.get('total')} items={len(d.get('items', []))}")
    else:
        fail("D. /provider/requests", f"HTTP {r.status_code}")

    # ---- E. filter by type ----
    r = get("/provider/requests", token=token, params={"type": "pharmacy"})
    if r.status_code == 200 and r.json().get("total") == 1 and r.json()["items"][0]["type"] == "pharmacy":
        ok("E. /requests?type=pharmacy total=1 type=pharmacy")
    else:
        fail("E. /requests?type=pharmacy", f"{r.status_code} {r.text[:200]}")

    # ---- F. filter by status ----
    r = get("/provider/requests", token=token, params={"status": "pending"})
    if r.status_code == 200 and r.json().get("total") == 5:
        ok("F. /requests?status=pending total=5")
    else:
        fail("F. /requests?status=pending", f"{r.status_code} {r.text[:200]}")

    # ---- G. Accept pharmacy ----
    r = post(f"/provider/requests/{id_pharmacy}/accept", token=token)
    if r.status_code in (200, 201):
        body = r.json()
        check = (
            body.get("status") == "accepted"
            and body.get("accepted_at")
            and any(t.get("status") == "accepted" and t.get("by_role") == "provider" for t in body.get("timeline", []))
            and any(log.get("action") == "accept" for log in body.get("provider_action_log", []))
        )
        if check:
            ok("G. Accept pharmacy → status=accepted, timeline+action_log appended")
        else:
            fail("G. Accept pharmacy response shape", json.dumps(body)[:400])
    else:
        fail("G. POST /requests/{id1}/accept", f"{r.status_code} {r.text[:200]}")

    # G.2 GET detail
    r = get(f"/provider/requests/{id_pharmacy}", token=token)
    if r.status_code == 200 and r.json().get("status") == "accepted":
        ok("G.2 GET /requests/:id detail confirms status=accepted")
    else:
        fail("G.2 detail", f"{r.status_code} status={r.json().get('status') if r.status_code==200 else 'n/a'}")

    # G.3 verify a notification of type 'request_status' was created
    r = get("/provider/notifications", token=token)
    if r.status_code == 200:
        notifs = r.json().get("items", [])
        has_status = any(n.get("type") == "request_status" and n.get("related_id") == id_pharmacy for n in notifs)
        if has_status:
            ok("G.3 notification of type request_status created for pharmacy accept")
        else:
            fail("G.3 notification request_status missing", f"got types={[n.get('type') for n in notifs[:10]]}")

    # ---- H. Start ----
    r = post(f"/provider/requests/{id_pharmacy}/start", token=token)
    if r.status_code in (200, 201) and r.json().get("status") == "in_progress" and r.json().get("started_at"):
        ok("H. Start pharmacy → status=in_progress, started_at set")
    else:
        fail("H. start", f"{r.status_code} {r.text[:200]}")

    # ---- I. Complete ----
    r = post(f"/provider/requests/{id_pharmacy}/complete", token=token)
    if r.status_code in (200, 201) and r.json().get("status") == "completed" and r.json().get("completed_at"):
        ok("I. Complete pharmacy → status=completed, completed_at set")
    else:
        fail("I. complete", f"{r.status_code} {r.text[:200]}")

    # ---- J. stats again ----
    r = get("/provider/dashboard/stats", token=token)
    if r.status_code == 200:
        s = r.json()
        if s.get("completed_today") == 1 and s.get("today_revenue") == 78 and s.get("pending_requests") == 4:
            ok("J. /dashboard/stats after complete (completed_today=1, today_revenue=78, pending=4)")
        else:
            fail("J. /dashboard/stats counts", json.dumps(s))

    # ---- K. Reject lab ----
    r = post(f"/provider/requests/{id_lab}/reject", token=token, json_body={"reason": "out of stock"})
    if r.status_code in (200, 201) and r.json().get("status") == "rejected" and r.json().get("rejection_reason") == "out of stock":
        ok("K. Reject lab with reason → status=rejected, rejection_reason set")
    else:
        fail("K. reject lab", f"{r.status_code} {r.text[:200]}")

    # ---- L. Radiology: accept → start → cancel ----
    r = post(f"/provider/requests/{id_radiology}/accept", token=token)
    ok_acc = r.status_code in (200, 201) and r.json().get("status") == "accepted"
    r = post(f"/provider/requests/{id_radiology}/start", token=token)
    ok_st = r.status_code in (200, 201) and r.json().get("status") == "in_progress"
    r = post(f"/provider/requests/{id_radiology}/cancel", token=token, json_body={"reason": "patient no-show"})
    ok_cn = r.status_code in (200, 201) and r.json().get("status") == "cancelled"
    if ok_acc and ok_st and ok_cn:
        ok("L. radiology accept→start→cancel chain works")
    else:
        fail("L. radiology chain", f"acc={ok_acc} start={ok_st} cancel={ok_cn}")

    # ---- M. terminal state transition ----
    r = post(f"/provider/requests/{id_pharmacy}/accept", token=token)
    if r.status_code == 400 and "cannot transition" in (r.text or "").lower():
        ok("M. terminal accept on completed → 400 BadRequest")
    else:
        fail("M. terminal transition guard", f"{r.status_code} {r.text[:200]}")

    # ---- N. schedule weekly ----
    r = get("/provider/schedule", token=token, params={"mode": "weekly"})
    if r.status_code == 200:
        sched = r.json()
        shape_ok = sched.get("mode") == "weekly" and "from" in sched and "to" in sched and "days" in sched and "count" in sched
        if not shape_ok:
            fail("N. schedule shape", json.dumps(sched)[:400])
        else:
            # Flatten all entries and look for id_pharmacy and check id_radiology absent
            all_entries = []
            for k, v in (sched.get("days") or {}).items():
                for it in v:
                    all_entries.append(it)
            ids_seen = [e.get("id") for e in all_entries]
            pharmacy_in = id_pharmacy in ids_seen
            radiology_absent = id_radiology not in ids_seen
            # statuses must only be accepted/in_progress/completed
            bad = [e for e in all_entries if e.get("status") not in ("accepted", "in_progress", "completed")]
            if pharmacy_in and radiology_absent and not bad:
                ok("N. /schedule?mode=weekly contains completed pharmacy, excludes cancelled radiology")
            else:
                fail(
                    "N. schedule contents",
                    f"pharmacy_in={pharmacy_in} radiology_absent={radiology_absent} bad_statuses={[e.get('status') for e in bad]}",
                )
    else:
        fail("N. /schedule", f"{r.status_code} {r.text[:200]}")

    # ---- O. notifications list ----
    r = get("/provider/notifications", token=token)
    if r.status_code == 200:
        d = r.json()
        notifs = d.get("items", [])
        new_req_count = sum(1 for n in notifs if n.get("type") == "new_request")
        status_count = sum(1 for n in notifs if n.get("type") == "request_status")
        unread = d.get("unread_count", 0)
        # 5 new_request from seed, plus ≥6 request_status (1 accept + 1 start + 1 complete on pharmacy, 1 reject on lab, accept+start+cancel on radiology)
        if new_req_count >= 5 and status_count >= 6 and unread > 0:
            ok(
                "O. /notifications counts",
                f"new_request={new_req_count} request_status={status_count} unread_count={unread}",
            )
        else:
            fail(
                "O. /notifications counts",
                f"new_request={new_req_count} request_status={status_count} unread_count={unread}",
            )
        first_notif_id = notifs[0]["id"] if notifs else None
    else:
        fail("O. /notifications", f"{r.status_code} {r.text[:200]}")
        first_notif_id = None

    # ---- P. mark single read ----
    if first_notif_id:
        r = post(f"/provider/notifications/{first_notif_id}/read", token=token)
        if r.status_code in (200, 201) and r.json().get("ok") is True:
            ok("P. POST /notifications/:id/read returns ok:true")
        else:
            fail("P. /notifications/:id/read", f"{r.status_code} {r.text[:200]}")

    # ---- Q. read-all ----
    r = post("/provider/notifications/read-all", token=token)
    if r.status_code in (200, 201) and r.json().get("ok") is True:
        ok("Q. POST /notifications/read-all ok:true")
    else:
        fail("Q. /notifications/read-all", f"{r.status_code} {r.text[:200]}")

    r = get("/provider/notifications", token=token)
    if r.status_code == 200 and r.json().get("unread_count") == 0:
        ok("Q.2 after read-all, unread_count=0")
    else:
        fail("Q.2 unread_count post read-all", f"{r.status_code} unread={r.json().get('unread_count') if r.status_code==200 else 'n/a'}")

    # ---- R. availability default + update ----
    r = get("/provider/availability", token=token)
    if r.status_code == 200 and r.json().get("status") == "offline":
        ok("R. GET /availability default offline")
    else:
        fail("R. availability default", f"{r.status_code} {r.text[:200]}")

    r = post("/provider/availability", token=token, json_body={"status": "accepting_orders"})
    if r.status_code in (200, 201) and r.json().get("status") == "accepting_orders" and r.json().get("last_online_at"):
        ok("R.2 POST /availability accepting_orders → updated, last_online_at set")
    else:
        fail("R.2 POST availability", f"{r.status_code} {r.text[:200]}")

    r = get("/provider/availability", token=token)
    if r.status_code == 200 and r.json().get("status") == "accepting_orders":
        ok("R.3 GET /availability confirms accepting_orders")
    else:
        fail("R.3 GET availability after set", f"{r.status_code} {r.text[:200]}")

    # ---- S. /me ----
    r = get("/provider/me", token=token)
    if r.status_code == 200:
        me = r.json()
        if me.get("account") and "profile" in me and me.get("availability", {}).get("status") == "accepting_orders":
            ok("S. GET /provider/me returns account+profile+availability(accepting_orders)")
        else:
            fail("S. /me shape", json.dumps(me)[:400])
    else:
        fail("S. /me", f"{r.status_code} {r.text[:200]}")

    # ---- T. second seed call idempotent ----
    r = post("/provider/seed", token=token)
    if r.status_code in (200, 201):
        b = r.json()
        if b.get("seeded") is False and isinstance(b.get("items"), list) and "already" in (b.get("message", "")):
            ok("T. second /provider/seed call idempotent (seeded=false)")
        else:
            fail("T. seed idempotent", json.dumps(b)[:300])
    else:
        fail("T. second seed", f"{r.status_code} {r.text[:200]}")

    # ---- U. seed/reset ----
    r = post("/provider/seed/reset", token=token)
    if r.status_code in (200, 201):
        b = r.json()
        if b.get("ok") is True and b.get("removed") == 5:
            ok("U. POST /provider/seed/reset removed=5")
        else:
            fail("U. /seed/reset shape", json.dumps(b)[:300])
    else:
        fail("U. /seed/reset", f"{r.status_code} {r.text[:200]}")

    r = get("/provider/requests", token=token)
    if r.status_code == 200 and r.json().get("total") == 0:
        ok("U.2 after reset GET /requests total=0")
    else:
        fail("U.2 after reset", f"{r.status_code} total={r.json().get('total') if r.status_code==200 else 'n/a'}")

    # ---- V. no auth → 401 ----
    r = get("/provider/requests")  # no token
    if r.status_code == 401:
        ok("V. GET /requests without Authorization → 401")
    else:
        fail("V. no-auth check", f"{r.status_code} {r.text[:200]}")

    # ---- W. patient token → 403 ----
    # Register a fresh patient via /api/v2/auth/register
    rand = uuid.uuid4().hex[:6]
    pat_phone = f"+9665{int(time.time()) % 10000000:07d}"
    pr = post(
        "/auth/register",
        {
            "name": f"Test Patient {rand}",
            "phone": pat_phone,
            "password": "Test@1234",
            "role": "patient",
        },
    )
    patient_token = None
    if pr.status_code in (200, 201):
        patient_token = pr.json().get("token")
    if not patient_token:
        # Fallback: try existing seed patient
        pr2 = post("/auth/login", {"phone": "+966509999999", "password": "Test@123"})
        if pr2.status_code in (200, 201):
            patient_token = pr2.json().get("token")
    if patient_token:
        r = get("/provider/requests", token=patient_token)
        if r.status_code == 403:
            ok("W. patient token → /provider/requests 403 Forbidden")
        else:
            fail("W. patient role guard", f"{r.status_code} {r.text[:200]}")
    else:
        warn("W. patient token not obtained", "skipped patient->403 check")

    # ---- X. Cross-tenant ----
    # First seed back original provider's data so we have a real id
    r = post("/provider/seed", token=token)
    new_items = r.json().get("items", []) if r.status_code in (200, 201) else []
    cross_target_id = None
    if new_items:
        cross_target_id = new_items[0].get("id")
    # Register a second provider
    try:
        email2, token2, _ = get_provider_token("pharmacy")
        if cross_target_id:
            r = get(f"/provider/requests/{cross_target_id}", token=token2)
            if r.status_code == 404:
                ok("X. cross-tenant GET /requests/:id → 404 (scoped)")
            else:
                fail("X. cross-tenant scope", f"{r.status_code} {r.text[:200]}")
        else:
            fail("X. cross-tenant", "no cross_target_id to test with")
    except Exception as e:
        fail("X. register second provider", str(e))

    # ---- Y. non-existent id ----
    r = post("/provider/requests/non-existent-id/accept", token=token)
    if r.status_code == 404:
        ok("Y. POST /requests/non-existent-id/accept → 404")
    else:
        fail("Y. non-existent accept", f"{r.status_code} {r.text[:200]}")

    # ---- Z. reject empty body ----
    # Pick a still-pending request from the freshly re-seeded items
    pending_id = None
    rlist = get("/provider/requests", token=token, params={"status": "pending"})
    if rlist.status_code == 200:
        pi = rlist.json().get("items", [])
        if pi:
            pending_id = pi[0]["id"]
    if pending_id:
        r = post(f"/provider/requests/{pending_id}/reject", token=token, json_body={})
        if r.status_code in (200, 201) and r.json().get("status") == "rejected":
            rr = r.json().get("rejection_reason")
            if rr in (None, "", "undefined"):
                ok("Z. reject with empty body still succeeds, rejection_reason undefined/None")
            else:
                # Acceptable per spec — reason optional. Note value.
                ok("Z. reject empty body succeeds (rejection_reason=" + str(rr) + ")")
        else:
            fail("Z. reject empty body", f"{r.status_code} {r.text[:200]}")
    else:
        warn("Z. no pending to reject", "skipped")

    return summary()


def summary():
    print("\n" + "=" * 70)
    print(f"SUMMARY  passed={len(PASSED)}  failed={len(FAILED)}  warn={len(WARN)}")
    if FAILED:
        print("\nFAILURES:")
        for f in FAILED:
            print(f"  ❌ {f}")
    if WARN:
        print("\nWARNINGS:")
        for w in WARN:
            print(f"  ⚠️ {w}")
    print("=" * 70)
    return 0 if not FAILED else 1


if __name__ == "__main__":
    sys.exit(main())
