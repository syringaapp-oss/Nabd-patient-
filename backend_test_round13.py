#!/usr/bin/env python3
"""
ROUND 13 — Provider App Phase 1 Backend Test Suite (NestJS via FastAPI proxy)

Base URL: http://localhost:8001/api/v2  (FastAPI proxy → NestJS 8002)
Admin login uses existing /auth/login (phone +966500000000, Admin@123) which returns role=admin.

LOG_ONLY mode is INTENTIONAL — OTPs are emitted to /var/log/supervisor/nestjs.out.log.
"""
import os
import re
import sys
import time
import json
import base64
import subprocess
import uuid
import requests
from datetime import datetime

BASE = "http://localhost:8001/api/v2"
NEST_LOG = "/var/log/supervisor/nestjs.out.log"

PASS = []
FAIL = []
SKIP = []

def _truncate(v, n=300):
    s = json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v
    return s if len(s) <= n else s[:n] + "...<truncated>"

def record(ok, name, info=""):
    if ok:
        PASS.append(name)
        print(f"  ✅ {name}  {info}")
    else:
        FAIL.append((name, info))
        print(f"  ❌ {name}  {info}")

def headers(token=None, extra=None):
    h = {"Content-Type": "application/json"}
    if token: h["Authorization"] = f"Bearer {token}"
    if extra: h.update(extra)
    return h

def req(method, path, *, token=None, json_body=None, params=None, expect=None, timeout=20):
    url = BASE + path
    r = requests.request(method, url, headers=headers(token), json=json_body, params=params, timeout=timeout)
    try:
        body = r.json()
    except Exception:
        body = {"_text": r.text[:200]}
    return r.status_code, body

# ============================================================
# Section: read OTP code from logs
# ============================================================
def latest_otp_for(email, purpose=None):
    """Tail the nestjs log and find the latest OTP issued for the given email (and optional purpose)."""
    try:
        with open(NEST_LOG, "r", encoding="utf-8", errors="ignore") as f:
            lines = f.readlines()
    except Exception:
        return None
    pat = re.compile(rf"OTP for {re.escape(email)} purpose=([a-z_]+)\s+\u2192\s+(\d{{6}})")
    for line in reversed(lines):
        m = pat.search(line)
        if m:
            if purpose and m.group(1) != purpose:
                continue
            return m.group(2)
    return None


# ============================================================
# Test driver
# ============================================================
def make_email(tag="r13"):
    return f"{tag}-{int(time.time()*1000)}-{uuid.uuid4().hex[:6]}@nabd.test"


def section(title):
    print("\n" + "="*70)
    print(title)
    print("="*70)


def main():
    # ============================================================
    # A) AUTH + OTP
    # ============================================================
    section("A) AUTH + OTP — /provider/auth/*")

    # Admin login first (for later admin tests)
    sc, body = req("POST", "/auth/login", json_body={"phone": "+966500000000", "password": "Admin@123"})
    admin_token = body.get("token") if sc in (200, 201) else None
    record(bool(admin_token), "Admin login (+966500000000)", f"status={sc} role={body.get('user',{}).get('role')}")

    # --- 1. POST /provider/auth/register ---
    pharm_email = make_email("pharm")
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": pharm_email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
    })
    ok = sc == 201 and body.get("account", {}).get("status") == "email_unverified" and body.get("account", {}).get("provider_type") == "pharmacy" \
         and set(body.get("required_documents", [])) == {"commercial_registration", "facility_license", "iban_letter"} \
         and body.get("otp", {}).get("cooldown_seconds") == 60 and body.get("otp", {}).get("log_only") is True
    record(ok, "Register pharmacy → 201 + correct required_documents + otp.log_only=true", f"status={sc} doc_count={len(body.get('required_documents',[]))}")

    # 14 provider types
    valid_types = ["pharmacy","hospital","clinic","doctor","laboratory","radiology","home_care","nursing","physiotherapy","ambulance","medical_supplier","nutrition","mental_health","telemedicine"]
    all_types_ok = True
    type_emails = {}
    for ptype in valid_types:
        email = make_email(f"pt-{ptype}")
        sc, body = req("POST", "/provider/auth/register", json_body={
            "email": email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": ptype
        })
        if sc != 201:
            all_types_ok = False
            print(f"      ⚠️  {ptype} failed status={sc} body={_truncate(body)}")
            break
        type_emails[ptype] = email
        # Wait briefly to avoid cooldown collision (different emails, so OK)
    record(all_types_ok, "All 14 provider_type values accepted")

    # Doctor returns different required docs
    doc_email = type_emails.get("doctor")
    if doc_email:
        # We already registered, need to fetch required docs from /auth/me — but doctor isn't verified. The register response from earlier should include required_documents
        # Re-call /provider/auth/register on a fresh doctor email to inspect required_documents
        d_email = make_email("doc")
        sc, body = req("POST", "/provider/auth/register", json_body={
            "email": d_email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "doctor"
        })
        rd = set(body.get("required_documents", []))
        expect_rd = {"national_id", "medical_license", "professional_cv", "iban_letter"}
        record(sc == 201 and rd == expect_rd, "Doctor provider_type returns {national_id,medical_license,professional_cv,iban_letter}", f"got={rd}")

    # Duplicate email -> 409
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": pharm_email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
    })
    record(sc == 409, "Re-register same email → 409", f"status={sc}")

    # Mismatched passwords
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": make_email("mm"), "password": "Pass1234", "confirm_password": "Pass9999", "provider_type": "pharmacy"
    })
    record(sc == 400, "Mismatched passwords → 400", f"status={sc}")

    # Weak password (<8 chars)
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": make_email("wk1"), "password": "abc12", "confirm_password": "abc12", "provider_type": "pharmacy"
    })
    record(sc == 400, "Weak password (<8 chars) → 400", f"status={sc}")

    # Weak password (letters only)
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": make_email("wk2"), "password": "abcdefgh", "confirm_password": "abcdefgh", "provider_type": "pharmacy"
    })
    record(sc == 400, "Letters-only password → 400", f"status={sc}")

    # Invalid email
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": "not-an-email", "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
    })
    record(sc == 400, "Invalid email → 400", f"status={sc}")

    # Invalid provider_type
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": make_email("bad"), "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "spaceship"
    })
    record(sc == 400, "Invalid provider_type → 400", f"status={sc}")

    # --- 2. POST /provider/auth/send-otp ---
    # OTP was already issued at register. Calling send-otp again within 60s should give 400 cooldown.
    sc, body = req("POST", "/provider/auth/send-otp", json_body={"email": pharm_email, "purpose": "email_verification"})
    cooled = sc == 400 and ("wait" in (body.get("message") or "").lower() or "cooldown" in (body.get("message") or "").lower())
    record(cooled, "send-otp within 60s → 400 'Please wait Xs'", f"status={sc} msg={body.get('message')}")

    # NOTE: We won't wait full 60s for cooldown test; we'll do it on a fresh email
    fresh_email = make_email("otp-fresh")
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": fresh_email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
    })
    record(sc == 201, "Fresh email registered (for OTP flow)", f"status={sc}")

    # Wait until OTP appears in log
    time.sleep(0.5)
    first_otp = latest_otp_for(fresh_email, "email_verification")
    record(bool(first_otp), "First OTP captured from log", f"otp={first_otp}")

    # --- 3. POST /provider/auth/verify-email ---
    # Wrong code 4 times then correct on the 5th → success (but spec says wrong 5 times → "too many attempts")
    # We'll first burn through 5 wrong codes to test the lockout.
    burn_email = make_email("burn")
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": burn_email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
    })
    record(sc == 201, "Register burn account", f"status={sc}")
    time.sleep(0.3)

    wrong_responses = []
    for i in range(5):
        sc, body = req("POST", "/provider/auth/verify-email", json_body={"email": burn_email, "code": "000000"})
        wrong_responses.append((sc, (body.get("message") or "")[:120]))
    last_msg = wrong_responses[-1][1].lower()
    # On 5th attempt: code matches OTP_MAX_ATTEMPTS (5) check at next call -> "too many attempts"
    # Logic: attempts counter ++ on each wrong, on 5th attempt the check `attempts>=5` fires AT THE BEGINNING (but attempts was 4 then increments to 5 if reached the matches block).
    # The check `if (doc.attempts >= OTP_MAX_ATTEMPTS)` is BEFORE the hash compare. So on the 6th call attempts is 5 -> we get the lockout.
    # 5th wrong attempt: attempts was 4 -> not yet >=5 -> hash mismatch -> attempts becomes 5, returns "incorrect code (0 attempts left)"
    # 6th wrong call: attempts is 5 -> "too many attempts"
    # So test the 6th call:
    sc6, body6 = req("POST", "/provider/auth/verify-email", json_body={"email": burn_email, "code": "111111"})
    msg6 = (body6.get("message") or "").lower()
    record("too many attempts" in msg6, "After 5 wrong codes: next verify → 'too many attempts'", f"6th status={sc6} msg={body6.get('message')}")

    # Correct OTP on fresh account → 201 with token
    sc, body = req("POST", "/provider/auth/verify-email", json_body={"email": fresh_email, "code": first_otp})
    token_fresh = body.get("token")
    role_in_jwt = None
    if token_fresh:
        try:
            payload_b64 = token_fresh.split(".")[1]
            payload_b64 += "=" * (-len(payload_b64) % 4)
            decoded = json.loads(base64.urlsafe_b64decode(payload_b64))
            role_in_jwt = decoded.get("role")
        except Exception:
            pass
    ok = sc in (200, 201) and body.get("account", {}).get("email_verified") is True and body.get("account", {}).get("status") == "email_verified" and role_in_jwt == "provider"
    record(ok, "verify-email with correct code → status=email_verified + JWT role=provider",
           f"status={sc} verified={body.get('account',{}).get('email_verified')} role={role_in_jwt}")

    provider_token_fresh = token_fresh  # save for use later

    # --- 4. POST /provider/auth/login ---
    sc, body = req("POST", "/provider/auth/login", json_body={"email": fresh_email, "password": "Pass1234"})
    fresh_login_token = body.get("token")
    record(sc in (200, 201) and bool(fresh_login_token), "Login with valid creds → token", f"status={sc}")

    # Lock account: register a victim and brute force login
    lock_email = make_email("lock")
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": lock_email, "password": "RealPass1", "confirm_password": "RealPass1", "provider_type": "pharmacy"
    })
    for i in range(5):
        req("POST", "/provider/auth/login", json_body={"email": lock_email, "password": "WrongPass1"})
    # 6th attempt with the real password — should still be locked because locked_until set after 5 failures
    sc, body = req("POST", "/provider/auth/login", json_body={"email": lock_email, "password": "RealPass1"})
    msg = (body.get("message") or "").lower()
    record(sc == 401 and "locked" in msg, "5x invalid password → account locked (subsequent login → 401 'temporarily locked')", f"status={sc} msg={body.get('message')}")

    # --- 5. POST /provider/auth/forgot-password ---
    sc, body = req("POST", "/provider/auth/forgot-password", json_body={"email": "nonexistent-" + uuid.uuid4().hex + "@nowhere.test"})
    record(sc in (200, 201) and body.get("ok") is True, "forgot-password for nonexistent email → {ok:true}", f"status={sc}")

    # For valid (fresh) email — but we just verified email & may have cooldown. Use a brand-new pharmacist
    pr_email = make_email("reset")
    req("POST", "/provider/auth/register", json_body={
        "email": pr_email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
    })
    # The registration just issued email_verification OTP. forgot-password creates a SEPARATE PASSWORD_RESET OTP (different purpose), so cooldown doesn't apply.
    time.sleep(0.2)
    sc, body = req("POST", "/provider/auth/forgot-password", json_body={"email": pr_email})
    record(sc in (200, 201) and body.get("ok") is True, "forgot-password for real email → {ok:true}", f"status={sc}")
    time.sleep(0.5)
    reset_otp = latest_otp_for(pr_email, "password_reset")
    record(bool(reset_otp), "password_reset OTP appears in log", f"otp={reset_otp}")

    # --- 6. POST /provider/auth/reset-password ---
    sc, body = req("POST", "/provider/auth/reset-password", json_body={"email": pr_email, "code": "000000", "new_password": "NewPass99"})
    record(sc == 400, "Reset with wrong code → 400", f"status={sc}")

    sc, body = req("POST", "/provider/auth/reset-password", json_body={"email": pr_email, "code": reset_otp, "new_password": "NewPass99"})
    record(sc in (200, 201) and bool(body.get("token")), "Reset with correct code → 201 + token", f"status={sc}")

    # Old password no longer works
    sc, body = req("POST", "/provider/auth/login", json_body={"email": pr_email, "password": "Pass1234"})
    record(sc == 401, "Old password rejected after reset", f"status={sc}")
    # New password works
    sc, body = req("POST", "/provider/auth/login", json_body={"email": pr_email, "password": "NewPass99"})
    record(sc in (200, 201) and bool(body.get("token")), "New password works after reset", f"status={sc}")

    # --- 7. GET /provider/auth/me ---
    sc, body = req("GET", "/provider/auth/me", token=provider_token_fresh)
    ok = sc == 200 and "account" in body and "profile" in body and "required_documents" in body
    record(ok, "GET /provider/auth/me returns {account, profile, required_documents}", f"status={sc} keys={list(body.keys())}")

    # ============================================================
    # B) PROFILE
    # ============================================================
    section("B) PROFILE — /provider/profile, /provider/profile/phones")

    # Use the fresh verified pharmacy
    PT = provider_token_fresh

    # 8. GET profile
    sc, body = req("GET", "/provider/profile", token=PT)
    record(sc == 200 and body.get("account_id"), "GET /provider/profile returns profile doc", f"status={sc}")

    # 9. PATCH profile
    sc, body = req("PATCH", "/provider/profile", token=PT, json_body={
        "display_name_ar": "صيدلية الاختبار",
        "address": {"city": "الرياض", "district": "الورود"},
        "geo": {"lat": 24.7136, "lng": 46.6753}
    })
    pc = body.get("profile_completeness")
    ok = sc == 200 and isinstance(pc, (int, float)) and 0 <= pc <= 100 and body.get("display_name_ar") == "صيدلية الاختبار"
    record(ok, "PATCH profile updates + returns profile_completeness 0..100", f"status={sc} pc={pc}")

    # 10. POST phone
    sc, body = req("POST", "/provider/profile/phones", token=PT, json_body={
        "type": "mobile", "number": "501234567", "is_primary": True
    })
    phone_id = None
    if isinstance(body.get("phones"), list) and body["phones"]:
        phone_id = body["phones"][-1].get("id")
    record(sc in (200, 201) and phone_id, "Add 1st phone", f"status={sc} id={phone_id}")

    # Add 4 more phones (total 5)
    added = 0
    last_added_id = phone_id
    for i in range(4):
        sc, body = req("POST", "/provider/profile/phones", token=PT, json_body={
            "type": "mobile", "number": f"50000000{i+2}", "is_primary": False
        })
        if sc in (200, 201): added += 1
        if isinstance(body.get("phones"), list) and body["phones"]:
            last_added_id = body["phones"][-1].get("id")
    record(added == 4, "Added 4 more phones (total 5)", f"added={added}")

    # 6th phone -> 400
    sc, body = req("POST", "/provider/profile/phones", token=PT, json_body={
        "type": "mobile", "number": "599999999", "is_primary": False
    })
    record(sc == 400, "6th phone → 400 'max 5'", f"status={sc} msg={body.get('message')}")

    # 11. DELETE phone
    sc, body = req("DELETE", f"/provider/profile/phones/{phone_id}", token=PT)
    record(sc == 200, "DELETE existing phone_id", f"status={sc}")
    # nonexistent
    sc, body = req("DELETE", f"/provider/profile/phones/{uuid.uuid4()}", token=PT)
    record(sc == 404, "DELETE nonexistent phone_id → 404", f"status={sc}")

    # 12. enabled_modules on non-hospital
    sc, body = req("PATCH", "/provider/profile", token=PT, json_body={"enabled_modules": ["doctors", "pharmacy"]})
    record(sc == 400 and "hospital" in (body.get("message") or "").lower(), "enabled_modules on pharmacy → 400 'only hospitals/clinics'", f"status={sc} msg={body.get('message')}")

    # ============================================================
    # C) KYC
    # ============================================================
    section("C) KYC — /provider/kyc/documents")

    tiny_png_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkAAIAAAoAAv/lxKUAAAAASUVORK5CYII="

    # 13. Upload commercial_registration
    sc, body = req("POST", "/provider/kyc/documents", token=PT, json_body={
        "doc_type": "commercial_registration",
        "file": {"mime": "image/png", "data_base64": tiny_png_b64, "original_name": "cr.png"}
    })
    cr_id = body.get("id")
    record(sc in (200, 201) and cr_id, "Upload commercial_registration PNG", f"status={sc} id={cr_id}")

    # 14. Re-upload same doc_type → updates existing
    sc, body = req("POST", "/provider/kyc/documents", token=PT, json_body={
        "doc_type": "commercial_registration",
        "file": {"mime": "image/png", "data_base64": tiny_png_b64, "original_name": "cr2.png"}
    })
    record(sc in (200, 201) and body.get("id") == cr_id, "Re-upload same doc_type → updates (no duplicate)", f"status={sc} id_match={body.get('id')==cr_id}")

    # Upload facility_license + iban_letter
    sc, body = req("POST", "/provider/kyc/documents", token=PT, json_body={
        "doc_type": "facility_license",
        "file": {"mime": "image/png", "data_base64": tiny_png_b64, "original_name": "fl.png"}
    })
    record(sc in (200, 201), "Upload facility_license", f"status={sc}")
    sc, body = req("POST", "/provider/kyc/documents", token=PT, json_body={
        "doc_type": "iban_letter",
        "file": {"mime": "image/png", "data_base64": tiny_png_b64, "original_name": "iban.png"}
    })
    record(sc in (200, 201), "Upload iban_letter", f"status={sc}")

    # 15. GET documents
    sc, body = req("GET", "/provider/kyc/documents", token=PT)
    ok = sc == 200 and isinstance(body.get("documents"), list) and isinstance(body.get("required"), list) and isinstance(body.get("missing"), list)
    record(ok, "GET kyc/documents → {documents, required, missing}", f"status={sc} docs={len(body.get('documents',[]))} missing={body.get('missing')}")

    # 16. Unsupported mime
    sc, body = req("POST", "/provider/kyc/documents", token=PT, json_body={
        "doc_type": "commercial_registration",
        "file": {"mime": "video/mp4", "data_base64": tiny_png_b64, "original_name": "vid.mp4"}
    })
    record(sc == 400, "Unsupported mime (video/mp4) → 400", f"status={sc} msg={body.get('message')}")

    # Test image/svg+xml too
    sc, body = req("POST", "/provider/kyc/documents", token=PT, json_body={
        "doc_type": "commercial_registration",
        "file": {"mime": "image/svg+xml", "data_base64": tiny_png_b64, "original_name": "x.svg"}
    })
    record(sc == 400, "Unsupported mime (svg+xml) → 400", f"status={sc}")

    # 17. > 8MB (the server caps DECODED bytes at 8MB; base64_len * 0.75 = bytes,
    # so we need >10.67MB base64 chars to exceed the 8MB limit)
    big_b64 = "A" * (11 * 1024 * 1024)  # ~11MB base64 ≈ 8.25MB decoded
    sc, body = req("POST", "/provider/kyc/documents", token=PT, json_body={
        "doc_type": "commercial_registration",
        "file": {"mime": "image/png", "data_base64": big_b64, "original_name": "huge.png"}
    })
    record(sc == 400, ">8MB upload → 400", f"status={sc} msg={(body.get('message') or '')[:80]}")

    # 18. Missing file
    sc, body = req("POST", "/provider/kyc/documents", token=PT, json_body={"doc_type": "commercial_registration"})
    record(sc == 400, "Missing file → 400", f"status={sc} msg={body.get('message')}")

    # ============================================================
    # D) BANK
    # ============================================================
    section("D) BANK — /provider/banks, /provider/bank-account")

    # 19. GET /provider/banks public
    sc, body = req("GET", "/provider/banks")
    record(sc == 200 and isinstance(body, list) and len(body) == 13, "GET /provider/banks (no auth) → 13 banks", f"status={sc} count={len(body) if isinstance(body, list) else 'N/A'}")

    # 20. POST bank-account
    sc, body = req("POST", "/provider/bank-account", token=PT, json_body={
        "bank_code": "rajhi", "holder_name": "Test Pharmacy", "iban": "SA0380000000608010167519"
    })
    record(sc in (200, 201) and body.get("review_status") == "pending", "POST bank-account valid → 201 pending", f"status={sc} review={body.get('review_status')}")

    # 21. POST again upserts
    sc, body = req("POST", "/provider/bank-account", token=PT, json_body={
        "bank_code": "snb", "holder_name": "Updated Pharmacy", "iban": "SA4420000001234567891234"
    })
    record(sc in (200, 201) and body.get("bank_code") == "snb" and body.get("review_status") == "pending",
           "POST bank-account again → upserts, review_status=pending", f"status={sc} bank={body.get('bank_code')}")

    # 22. Invalid IBAN
    sc, body = req("POST", "/provider/bank-account", token=PT, json_body={
        "bank_code": "rajhi", "holder_name": "X", "iban": "AE123456789012345678901"
    })
    record(sc == 400, "Invalid IBAN (AE) → 400", f"status={sc}")
    sc, body = req("POST", "/provider/bank-account", token=PT, json_body={
        "bank_code": "rajhi", "holder_name": "X", "iban": "SA123"
    })
    record(sc == 400, "Invalid IBAN (SA123) → 400", f"status={sc}")

    # 23. Unknown bank_code
    sc, body = req("POST", "/provider/bank-account", token=PT, json_body={
        "bank_code": "bogus_bank", "holder_name": "X", "iban": "SA0380000000608010167519"
    })
    record(sc == 400, "Unknown bank_code → 400", f"status={sc}")

    # Restore valid bank for onboarding submit
    req("POST", "/provider/bank-account", token=PT, json_body={
        "bank_code": "rajhi", "holder_name": "Test Pharmacy", "iban": "SA0380000000608010167519"
    })

    # ============================================================
    # E) ONBOARDING SUBMIT
    # ============================================================
    section("E) ONBOARDING SUBMIT — /provider/onboarding/submit")

    # 24. Submit incomplete (missing display name etc.) — register a new account that hasn't filled anything
    incomp_email = make_email("incomp")
    sc, body = req("POST", "/provider/auth/register", json_body={
        "email": incomp_email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
    })
    time.sleep(0.4)
    inc_otp = latest_otp_for(incomp_email, "email_verification")
    sc, body = req("POST", "/provider/auth/verify-email", json_body={"email": incomp_email, "code": inc_otp})
    inc_token = body.get("token")
    sc, body = req("POST", "/provider/onboarding/submit", token=inc_token)
    record(sc == 400, "Submit without display_name_ar → 400", f"status={sc} msg={body.get('message')}")

    # 25. Submit complete (our PT account is fully equipped now)
    sc, body = req("POST", "/provider/onboarding/submit", token=PT)
    status_now = body.get("account", {}).get("status")
    record(sc in (200, 201) and status_now == "pending_admin_approval",
           "Submit with all pieces → status=pending_admin_approval", f"status={sc} acct_status={status_now}")

    # Capture pharmacy account_id for admin tests
    sc, me_body = req("GET", "/provider/auth/me", token=PT)
    pharm_account_id = me_body.get("account", {}).get("id")

    # ============================================================
    # F) OPERATORS
    # ============================================================
    section("F) OPERATORS — /provider/operators/*")

    # 26. GET operators
    sc, body = req("GET", "/provider/operators", token=PT)
    record(sc == 200 and isinstance(body, list), "GET /provider/operators → array", f"status={sc} n={len(body) if isinstance(body, list) else 'N/A'}")

    # 27. Invite pharmacist
    op_email = make_email("op-pharm")
    sc, body = req("POST", "/provider/operators/invite", token=PT, json_body={
        "email": op_email, "role": "pharmacist", "full_name": "Op One", "phone": "+966500000111"
    })
    op_id = body.get("id"); invite_token = body.get("invite_token_log_only")
    perms = body.get("permissions") or []
    record(sc in (200, 201) and op_id and invite_token and len(perms) == 5, "Invite pharmacist → 201 + 5 default perms", f"status={sc} perms_count={len(perms)}")

    # 28. Invite as owner → 400
    sc, body = req("POST", "/provider/operators/invite", token=PT, json_body={
        "email": make_email("ownr"), "role": "owner"
    })
    record(sc == 400, "Invite role=owner → 400", f"status={sc} msg={body.get('message')}")

    # 29. Duplicate email for same provider → 409
    sc, body = req("POST", "/provider/operators/invite", token=PT, json_body={
        "email": op_email, "role": "pharmacist"
    })
    record(sc == 409, "Duplicate invite email → 409", f"status={sc}")

    # 30. Accept invite
    sc, body = req("POST", "/provider/operators/accept-invite", json_body={
        "email": op_email, "token": invite_token, "password": "OpPass123", "full_name": "Op One", "phone": "+966500000111"
    })
    record(sc in (200, 201) and body.get("status") == "active", "Accept invite → status=active", f"status={sc} op_status={body.get('status')}")

    # 31. PATCH operator role → lab_technician
    sc, body = req("PATCH", f"/provider/operators/{op_id}", token=PT, json_body={"role": "lab_technician"})
    new_perms = body.get("permissions") or []
    has_lab_perms = "lab.results.publish" in new_perms and "lab.bookings.manage" in new_perms
    record(sc == 200 and body.get("role") == "lab_technician" and has_lab_perms,
           "PATCH role=lab_technician → updates perms", f"status={sc} role={body.get('role')} perms={len(new_perms)}")

    # 32. Disable
    sc, body = req("POST", f"/provider/operators/{op_id}/disable", token=PT, json_body={"reason": "test"})
    record(sc in (200, 201) and body.get("status") == "disabled", "Disable operator → status=disabled", f"status={sc}")

    # 33. Enable
    sc, body = req("POST", f"/provider/operators/{op_id}/enable", token=PT)
    record(sc in (200, 201) and body.get("status") == "active", "Enable operator → status=active", f"status={sc}")

    # 34. Revoke
    sc, body = req("DELETE", f"/provider/operators/{op_id}", token=PT)
    record(sc == 200 and body.get("ok") is True, "DELETE operator → revoked", f"status={sc}")

    # ============================================================
    # G) ADMIN APPROVAL
    # ============================================================
    section("G) ADMIN APPROVAL — /admin/providers/*")

    # 35. List pending
    sc, body = req("GET", "/admin/providers", token=admin_token, params={"status": "pending_admin_approval"})
    items = body.get("items") if isinstance(body, dict) else None
    record(sc == 200 and isinstance(items, list) and isinstance(body.get("total"), int),
           "GET /admin/providers?status=pending_admin_approval → paginated", f"status={sc} total={body.get('total')} count={len(items) if items else 0}")

    # confirm our pharm_account_id is in there
    found = any(i.get("id") == pharm_account_id for i in (items or []))
    record(found, "Our pharmacy account appears in pending list", f"id={pharm_account_id}")

    # 36. Detail
    sc, body = req("GET", f"/admin/providers/{pharm_account_id}", token=admin_token)
    has_all = sc == 200 and all(k in body for k in ("account", "profile", "documents", "bank"))
    record(has_all, "GET /admin/providers/:id → {account, profile, documents, bank}", f"status={sc} keys={list(body.keys())}")

    # Create 3 more provider accounts in pending_admin_approval for the next admin actions
    def create_pending_provider():
        em = make_email("pend")
        req("POST", "/provider/auth/register", json_body={
            "email": em, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
        })
        time.sleep(0.4)
        otp = latest_otp_for(em, "email_verification")
        r = req("POST", "/provider/auth/verify-email", json_body={"email": em, "code": otp})
        tok = r[1].get("token")
        # Build profile
        req("PATCH", "/provider/profile", token=tok, json_body={
            "display_name_ar": "صيدلية تجريبية " + em[:6],
            "address": {"city": "الرياض", "district": "X"},
            "geo": {"lat": 24.7, "lng": 46.7}
        })
        req("POST", "/provider/profile/phones", token=tok, json_body={"type": "mobile", "number": "500000000", "is_primary": True})
        for dt in ("commercial_registration", "facility_license", "iban_letter"):
            req("POST", "/provider/kyc/documents", token=tok, json_body={
                "doc_type": dt,
                "file": {"mime": "image/png", "data_base64": tiny_png_b64, "original_name": f"{dt}.png"}
            })
        req("POST", "/provider/bank-account", token=tok, json_body={
            "bank_code": "rajhi", "holder_name": "X Pharmacy", "iban": "SA0380000000608010167519"
        })
        r = req("POST", "/provider/onboarding/submit", token=tok)
        acct = r[1].get("account") or {}
        return acct.get("id"), tok

    reject_id, _ = create_pending_provider()
    changes_id, _ = create_pending_provider()
    suspend_id, suspend_tok = create_pending_provider()

    # 37. Approve our original pharm
    sc, body = req("POST", f"/admin/providers/{pharm_account_id}/approve", token=admin_token, json_body={"note": "ok"})
    record(sc in (200, 201) and body.get("status") == "approved" and body.get("approved_at"),
           "POST /admin/providers/:id/approve → status=approved + approved_at", f"status={sc} st={body.get('status')}")

    # Verify documents all marked approved
    sc, body = req("GET", f"/admin/providers/{pharm_account_id}", token=admin_token)
    all_docs_approved = all(d.get("review_status") == "approved" for d in (body.get("documents") or []))
    record(all_docs_approved, "After approve: all documents.review_status='approved'", f"docs={[d.get('review_status') for d in (body.get('documents') or [])]}")

    # 38. Reject (fresh pending)
    sc, body = req("POST", f"/admin/providers/{reject_id}/reject", token=admin_token, json_body={"reason": "incomplete"})
    record(sc in (200, 201) and body.get("status") == "rejected", "POST /admin/providers/:id/reject → status=rejected", f"status={sc} st={body.get('status')}")

    # 39. Request changes
    sc, body = req("POST", f"/admin/providers/{changes_id}/request-changes", token=admin_token, json_body={
        "note": "please replace facility license", "docs_needing_replacement": ["facility_license"]
    })
    record(sc in (200, 201) and body.get("status") == "needs_changes", "POST /admin/providers/:id/request-changes → status=needs_changes", f"status={sc} st={body.get('status')}")
    # check facility_license needs_replacement
    sc, body = req("GET", f"/admin/providers/{changes_id}", token=admin_token)
    fl = next((d for d in (body.get("documents") or []) if d.get("doc_type") == "facility_license"), None)
    record(bool(fl) and fl.get("review_status") == "needs_replacement", "facility_license marked needs_replacement", f"fl={fl.get('review_status') if fl else None}")

    # 40. Suspend (need approved first)
    req("POST", f"/admin/providers/{suspend_id}/approve", token=admin_token, json_body={})
    sc, body = req("POST", f"/admin/providers/{suspend_id}/suspend", token=admin_token, json_body={"reason": "spam"})
    record(sc in (200, 201) and body.get("status") == "suspended", "POST /admin/providers/:id/suspend (approved→suspended)", f"status={sc} st={body.get('status')}")

    # Non-admin trying /admin/providers/*
    sc, body = req("GET", "/admin/providers", token=PT)
    record(sc == 403, "Non-admin GET /admin/providers → 403", f"status={sc}")

    # ============================================================
    # H) AUDIT LOGS — direct DB check
    # ============================================================
    section("H) AUDIT LOGS — Mongo direct query")

    # Use the mongo shell from the container
    actions_needed = [
        "auth.register", "auth.login", "kyc.document_uploaded", "bank.created",
        "onboarding.submitted", "operator.invited", "operator.accepted", "admin.provider_approved"
    ]
    try:
        mongo_url = None
        with open("/app/backend/.env") as f:
            for line in f:
                if line.startswith("MONGO_URL="):
                    mongo_url = line.split("=", 1)[1].strip().strip('"')
        # Get DB name (default "nabd_nestjs")
        db_name = "nabd_nestjs"
        if mongo_url and "/" in mongo_url.split("//", 1)[1]:
            after_slash = mongo_url.split("//", 1)[1].split("/", 1)[1]
            db_part = after_slash.split("?", 1)[0]
            if db_part: db_name = db_part
        cmd = f"mongosh '{mongo_url}' --quiet --eval 'db.getSiblingDB(\"{db_name}\").provider_audit_logs.distinct(\"action\")'"
        out = subprocess.check_output(cmd, shell=True, timeout=20).decode(errors="ignore")
        found_actions = set()
        for a in actions_needed:
            if a in out:
                found_actions.add(a)
        missing = [a for a in actions_needed if a not in found_actions]
        record(not missing, f"provider_audit_logs has all required actions",
               f"found={len(found_actions)}/{len(actions_needed)} missing={missing}")
    except Exception as e:
        record(False, "Audit logs Mongo check", f"error: {e}")

    # ============================================================
    # I) STORAGE
    # ============================================================
    section("I) STORAGE — /storage/*")

    # Need an authed user. Use the approved pharmacy token.
    sc, body = req("POST", "/storage/upload", token=PT, json_body={
        "mime": "image/png", "data_base64": tiny_png_b64, "original_name": "test.png"
    })
    obj_id = body.get("id")
    record(sc in (200, 201) and obj_id and body.get("mime") == "image/png" and isinstance(body.get("size_bytes"), int),
           "POST /storage/upload → {id, mime, size_bytes}", f"status={sc} id={obj_id} size={body.get('size_bytes')}")

    # GET as owner
    sc, body = req("GET", f"/storage/{obj_id}", token=PT)
    record(sc == 200 and body.get("data_base64") == tiny_png_b64, "GET /storage/:id as owner → returns data", f"status={sc}")

    # GET as different provider account → 403
    other_email = make_email("other")
    req("POST", "/provider/auth/register", json_body={
        "email": other_email, "password": "Pass1234", "confirm_password": "Pass1234", "provider_type": "pharmacy"
    })
    time.sleep(0.4)
    otp2 = latest_otp_for(other_email, "email_verification")
    r = req("POST", "/provider/auth/verify-email", json_body={"email": other_email, "code": otp2})
    other_token = r[1].get("token")
    sc, body = req("GET", f"/storage/{obj_id}", token=other_token)
    record(sc == 403, "GET /storage/:id as different provider → 403", f"status={sc}")

    # ============================================================
    # Summary
    # ============================================================
    total = len(PASS) + len(FAIL)
    print("\n" + "="*70)
    print(f"OVERALL: {len(PASS)}/{total} PASS")
    print("="*70)
    if FAIL:
        print("\n❌ FAILURES:")
        for name, info in FAIL:
            print(f"  - {name}: {info}")
    print(f"\n{len(PASS)}/{total} PASS")
    return 0 if not FAIL else 1


if __name__ == "__main__":
    sys.exit(main())
