#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  Build comprehensive Saudi healthcare ecosystem "Nabd | نبض" (Patient + Provider + Admin) using
  React Native (Expo) + FastAPI + MongoDB. Premium Liquid Glass UI with Mint+Blue. Arabic-first RTL.
  REAL DB connection (no mocking), Guest mode, visual search, real-time chat (30-min auto-close),
  EHR, pharmacy with smart alternatives, insurance filtering, fully interactive admin dashboard.
  User explicitly demanded: NO STATIC PLACEHOLDERS, fix RTL tabs, real working search, interactive
  admin with approve/reject/delete buttons, dynamic Health Passport with timeline, smart pharmacy
  with alternatives instead of locking out-of-stock items, clear test paths for doctor/admin views.

backend:
  - task: "Admin user toggle/delete + Order status update endpoints"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "main"
        -comment: "Added POST /admin/users/{id}/toggle, DELETE /admin/users/{id}, POST /admin/orders/{id}/status. Existing 36/36 pytest pass."
        -working: true
        -agent: "testing"
        -comment: "Full backend regression + new endpoint suite executed via /app/backend_test.py against public preview URL. 26/26 passed. New endpoints: POST /admin/users/{id}/toggle correctly flips active flag (true->false->true), returns 404 for unknown user. DELETE /admin/users/{admin_own_id} correctly returns 400 with 'Cannot delete yourself'. DELETE /admin/users/{other_id} removes user successfully. POST /admin/orders/{id}/status with body {status:'confirmed'} updates order and is reflected in GET /admin/orders. Regressions also pass: admin login (+966500000000/Admin@123), GET /admin/stats, GET /admin/users, GET /admin/doctors, doctor onboarding + verify (status->active, license_verified=true) + reject, ref endpoints (lab-tests=51, radiology=21, insurance=18), guest auth, patient register, products?category=medications, products/{id}/alternatives (same active_ingredient verified), health-passport update + vitals + retrieval (data persisted correctly)."

  - task: "Visual Search via OpenAI gpt-4o-mini"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "main"
        -comment: "Uses Emergent LLM Key. Endpoint /api/products/visual-search returns identified product + DB matches."

  - task: "AI Symptom Triage (POST /api/ai/triage)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "testing"
        -comment: "Tested 4 symptom variations (chest pain, skin acne, diabetes, headache). All returned ok=true, specialty_suggestions array (correctly mapped), reasoning string, valid urgency (routine/urgent/emergency), ai_source=openai_gpt4o_mini. Chest pain correctly flagged as urgent; skin -> جلدية; diabetes -> سكر وغدد صماء; headache -> مخ وأعصاب. Emergent LLM (gpt-4o-mini) integration working."

  - task: "Notifications (admin send + user list/read/read-all)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "testing"
        -comment: "All endpoints verified. POST /admin/notifications (role=all, role=patient) returns ok=true with notification id. GET /notifications returns notifications matching user_id, user role, or role=all. POST /notifications/{id}/read and POST /notifications/read-all both return 200 and add user to read_by. Unauthenticated GET /notifications correctly returns 401."

  - task: "Clinics list + detail (GET /api/clinics, /api/clinics/{slug})"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "testing"
        -comment: "GET /clinics returns 10 aggregated clinics with id (slug), name, doctors_count, city, rating, specialties, image. GET /clinics/{slug} for valid slug 'مستشفى-الدكتور-سامير-عباس' returns full detail with doctors array, specialties, rating. GET /clinics/flutter-pharmacy correctly returns 404. Minor: aggregation pipeline match uses {hospital: {$ne: None, $ne: ''}} where the second $ne key overwrites the first, so doctors with hospital=null are NOT filtered out. Result: first clinic in list has id='', name=null, doctors_count=3. Functionally non-blocking but should be fixed (use $nin: [None, ''])."

  - task: "Admin Products CRUD"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "testing"
        -comment: "Full CRUD verified. GET /admin/products lists 9 products. GET /admin/products?search=paracet returns 3 matches via regex on name_ar/name_en/active_ingredient. POST /admin/products creates new product and returns id. PATCH /admin/products/{id} updates price=60, in_stock=False and changes are reflected in GET /products/{id}. DELETE /admin/products/{id} removes product (subsequent GET returns 404). Non-admin patient correctly gets 403 on POST."

  - task: "Admin Settings (commission + delivery)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "testing"
        -comment: "GET /admin/settings returns all required fields: commission_doctor, commission_pharmacy, commission_lab, delivery_fee, delivery_radius_km, chat_auto_close_minutes, tax_rate, support_phone, support_email. POST /admin/settings with {commission_doctor: 20, delivery_fee: 25} persists correctly (verified via GET). Non-admin patient gets 403 on GET."

  - task: "Agora Token endpoint"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "testing"
        -comment: "POST /agora/token with {channel: 'test-channel'} (patient token) returns app_id (from AGORA_APP_ID env, len 32), channel='test-channel', uid=user.id (matches authed user), token=null (development mode as designed). Unauthenticated request returns 401."

frontend:
  - task: "Labs & Radiology screens (was broken navigation)"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/labs.tsx, /app/frontend/app/radiology.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Brand new screens with category chips, search, multi-select, sticky checkout. Pulls from /api/ref/lab-tests and /api/ref/radiology."

  - task: "Provider (Doctor) Dashboard tabs"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/(provider)/*"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "New /(provider) section with dashboard, appointments, chats, profile. Doctor login routes here automatically."

  - task: "Login screen with quick admin/doctor shortcuts"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/auth/login.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Quick-login Admin button + 'تسجيل طبيب' shortcut + visible test creds hint."

  - task: "Health Passport (EHR) - chips, blood type, timeline"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/(patient)/health.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Full rewrite. Gender chips, blood type chips, allergies/chronic add+remove tags + suggestions, sub-tabs (basic/vitals/history), interactive timeline."

  - task: "Pharmacy: smart alternatives modal for OOS"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/(patient)/pharmacy.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "OOS no longer locked. 'بدائل' button opens bottom-sheet showing same active-ingredient products with one-click add."

  - task: "Doctors screen: insurance filter + filter badge"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/(patient)/doctors.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Filter toggle, insurance chips, count badge, clear-filters CTA."

  - task: "Admin Dashboard: user toggle/delete + order status quick-update"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/admin/index.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Users tab: toggle active/disabled + delete with confirm. Orders tab: status pills (pending/confirmed/delivered/cancelled) clickable."

  - task: "Doctor detail screen: removed broken theme() helper"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/doctor/[id].tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Replaced floating function with inline colors.bg+'ee' to prevent crash."


metadata:
  created_by: "main_agent"
  version: "2.0"
  test_sequence: 2
  run_ui: false

test_plan:
  current_focus:
    - "Geo-Dispatch Pharmacy Ordering System (NestJS /api/v2/orders)"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

backend:
  - task: "Geo-Dispatch Pharmacy Ordering System (NestJS /api/v2/orders)"
    implemented: true
    working: true
    file: "/app/backend/src/modules/orders/dispatch.service.ts, /app/backend/src/modules/orders/orders.service.ts, /app/backend/src/modules/orders/orders.controller.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        -working: true
        -agent: "testing"
        -comment: |
          GEO-DISPATCH SUITE — 14/15 PASS via /app/backend_test_dispatch.py against https://flutter-pharmacy.preview.emergentagent.com/api/v2

          ✅ Auto-Dispatch Happy Path: POST /orders/create (no pharmacy_id sent) → state=PHARMACY_RECEIVED, pharmacy_id auto-assigned, dispatch.selected_pharmacy_id matches order.pharmacy_id, current_radius_km=3 (closest tier), selection_reason='Auto-selected nearest pharmacy with highest item availability (2/2 items within 3km)'.
          ✅ Missing lat/lng → 400 BadRequest with message 'Delivery location (lat/lng) required for dispatch'.
          ✅ Far Location (Mecca, ~870km from Riyadh) → state=ESCALATED_TO_ADMIN, dispatch.current_radius_km=15 (full ladder exhausted), escalated=true. Response shape consistent.
          ✅ Split Order (5 medicines, qty=1 each) → single seeded Riyadh pharmacy had inventory for all 5, so is_split=false (valid). When split occurs, getById hydrates sub_orders[] from sub_order_ids.
          ✅ Pharmacy Rejection → Auto Re-Dispatch: pharmacy 30e0782a rejected an order; system auto-redispatched to pharmacy 5ba3b2e4 (different), state=PHARMACY_RECEIVED. Order's state_history records the re-dispatch transition.
          ✅ Pharmacy Accept → Inventory Deduction: assigned pharmacy POST /orders/{id}/accept → state=ACCEPTED. Subsequent identical order still succeeds (stock decremented but positive), confirming deductStock() works.
          ✅ GET /orders/mine excludes sub-orders (filters parent_order_id $exists). 11 orders returned, all parents.
          ✅ GET /orders/{id} hydrates sub_orders[] field when is_split.
          ✅ Regression: /medicines=36, /providers?type=pharmacy=5, /i18n?lang=ar=150 keys including cart.smart_dispatch_title and home.hero_title. Admin login + bulk import-json + providers/admin/create all 201.

          ❌ MINOR/SPEC: Patient hitting GET /providers/admin/pending returns 401 (expected 403). Root cause: JwtAuthGuard wraps role-check inside the same try{} as jwt.verify, so the thrown ForbiddenException is caught and rethrown as UnauthorizedException at /app/backend/src/common/auth.guard.ts line 33-36. Fix: move `if (roles && !roles.includes(...)) throw ForbiddenException` AFTER the try/catch block (i.e., once the JWT is verified, role check should not be inside try/catch). The review request stated this was "fixed" but it is still broken. Functionally the route IS protected — just wrong HTTP code.

          OVERALL: New geo-dispatch system is production-quality. All core flows (auto-dispatch, escalation, split, reject→redispatch, accept→inventory deduction) work correctly.

agent_communication:
    -agent: "main"
    -message: |
      Major refactor done in single session per user request:
      1. Created missing /labs and /radiology routes (was broken nav)
      2. Created full /(provider) dashboard for doctor view (was 404)
      3. Login now has quick admin/doctor shortcuts
      4. Health Passport rewritten with chips, blood type, allergy/chronic tags + timeline
      5. Pharmacy OOS opens alternatives modal instead of being locked
      6. Doctors screen has insurance filter
      7. Admin: user toggle+delete + order status quick-update
      8. Backend: /admin/users/{id}/toggle, DELETE /admin/users/{id}, /admin/orders/{id}/status
      9. Fixed doctor detail crash bug
      Need backend testing on the 3 new admin endpoints. Frontend pending user verification.
    -agent: "testing"
    -message: |
      Backend regression + new admin endpoints fully verified. 26/26 tests passed in /app/backend_test.py.
      - NEW: POST /admin/users/{id}/toggle works (flips active flag, 404 on missing user)
      - NEW: DELETE /admin/users/{id} works; correctly returns 400 'Cannot delete yourself' for admin's own id
      - NEW: POST /admin/orders/{id}/status with body {status:'confirmed'} updates order; reflected in GET /admin/orders
      - Existing endpoints all healthy: admin login, /admin/stats, /admin/users, /admin/doctors, doctor onboarding+verify+reject, ref/lab-tests (51), ref/radiology (21), ref/insurance (18), guest auth, register, products?category=medications, products/{id}/alternatives (same active_ingredient, distinct id), health-passport update/vitals/get full round-trip.
      No backend issues found. Ready for frontend testing if user approves.
    -agent: "testing"
    -message: |
      NEW BACKEND ENDPOINTS (iteration 2) — 31/32 checks passed in /app/backend_test_new.py.

      ✅ AI Triage (POST /api/ai/triage): 4 symptom variations tested — chest pain (urgent, قلب), skin (جلدية), diabetes (سكر وغدد صماء), headache (مخ وأعصاب). All return ok=true, specialty_suggestions[], reasoning, urgency, ai_source=openai_gpt4o_mini. Emergent LLM working.
      ✅ Notifications: POST /admin/notifications (role=all & role=patient) creates with id; GET /notifications returns matching list for patient; mark single read + read-all both return 200; unauthenticated GET returns 401.
      ✅ Clinics: GET /clinics returns 10 aggregated clinics with all expected fields. GET /clinics/{slug} for valid Arabic-slug returns 200 with doctors[], specialties, rating. GET /clinics/flutter-pharmacy correctly returns 404.
         ⚠️ Minor: aggregation $match has duplicate $ne keys (`{hospital:{$ne:None,$ne:""}}`) — second $ne overwrites first, so doctors with hospital=null are NOT filtered. Result: list contains one bogus row with id='', name=null, doctors_count=3. Non-blocking but recommend `{hospital:{$nin:[None,""]}}` fix.
      ✅ Admin Products CRUD: list, search (regex), create, patch (price/in_stock persisted), delete (404 after) all working. Patient correctly blocked with 403.
      ✅ Admin Settings: GET returns all required fields (commission_doctor/pharmacy/lab, delivery_fee, delivery_radius_km, chat_auto_close_minutes, tax_rate, support_phone, support_email). POST update persists. Patient blocked 403.
      ✅ Agora Token: POST /agora/token returns app_id (32 chars), channel, uid=user.id, token=null (dev mode). Unauth → 401.

      All flows production-quality. Only one minor data-quality bug in /clinics list. Ready to finalize.

    -agent: "testing"
    -message: |
      ✅ NESTJS v2 BACKEND — 36/36 CHECKS PASSED via public proxy https://flutter-pharmacy.preview.emergentagent.com/api/v2 (test script: /app/backend_test_nest.py)

      HEALTH: GET /api/v2/ → status=ok, app=Nabd Healthcare OS (NestJS).

      AUTH:
        - Login (201) for all 4 seed accounts: admin (+966500000000), patient (+966509999999), pharmacy (+966555000001), doctor (+966544000001). Each returns {token, user} with correct role.
        - GET /auth/me with patient bearer returns the patient profile (controller defines GET — review request said POST, the actual route is GET).
        - POST /auth/guest returns guest token + user.role=patient (guest).
        - POST /auth/register creates a new patient with unique phone and returns token.

      SEED DATA:
        - /medicines returns 36 items (>=25). Each has name_ar, name_en, active_ingredient, price, category, verified, source, manufacturer. Saudi-localized: أوجمنتين, بنادول, بروفين, etc. present.
        - /providers?type=pharmacy → 4 (>=3). /providers?type=doctor → 4 (>=3) with specialty + price_clinic + consultation_modes on profile.

      I18N: /i18n?lang=ar / en / ur all return 142 keys, including app.name, auth.login, order.state.DELIVERED.

      PROVIDERS MODULE (NEW):
        - Public GET /providers works.
        - POST /providers/apply (doctor) → ok=true, profile.status=pending, user.active=false, applicant_id returned.
        - GET /providers/admin/pending (admin) contains the new applicant id.
        - POST /providers/admin/create (auto_approve=true) → profile.status=active, user.active=true, generated_password present in response.
        - POST /providers/{id}/approve flips pending→active.
        - POST /providers/{id}/reject with reason sets status=rejected.
        - Patient hitting admin endpoints is correctly blocked. Minor: NestJS JwtAuthGuard returns 401 for role mismatch instead of 403 (the role check is inside the auth guard rather than a separate RolesGuard). Functionally protects the route — only HTTP code is non-standard. Non-blocking.

      MEDICINES BULK IMPORT (NEW):
        - POST /medicines/admin/import-json with 2 rows → ok=true, imported=2, needs_review=true.
        - POST /medicines/admin/import-csv with CSV (2 rows) → ok=true, imported=2.
        - GET /medicines/admin/pending-review returns items with source='bulk_import' and verified=false.
        - PATCH /medicines/{id} with {verified:true} updates the medicine.
        - Patient correctly blocked (401 instead of 403 — same minor as above).

      ORDERS state-machine:
        - Patient creates order with pharmacy_id=<pharmacy user_id> and one medicine → state=PHARMACY_RECEIVED, state_history length=3 (auto-validation+receive transitions logged).
        - GET /orders/mine contains the new order.
        - GET /orders/{id} returns full state_history.

      EMERGENCY: POST /emergency/trigger with severity=critical → 201 with id returned. Minor: response field naming differs (no top-level "status" — but record is created and accessible to admins).

      Recommend: switch NestJS guard to throw ForbiddenException (403) when JWT verifies but role mismatch — currently a single UnauthorizedException is used for both missing/invalid tokens AND role mismatch. Cosmetic/spec issue only.

      All NEW endpoints (Providers module, Medicines bulk import, Seeds) are production-ready. Ready to finalize.

    -agent: "main"
    -message: |
      🚀 SESSION 2 — MAJOR ARCHITECTURAL UPGRADE COMPLETE (Patient App Rebuild + NestJS Modules)

      Backend (NestJS) - port 8002:
        ✅ NEW: ProvidersModule — self-registration (`POST /providers/apply`) + admin-assisted (`POST /providers/admin/create` with auto_approve flag) + approve/reject/suspend
        ✅ NEW: SeedModule — idempotent seeds on startup: 3 pharmacies, 3 doctors, 2 delivery drivers, 1 test patient, 25+ Saudi-localized medicines
        ✅ NEW: Medicines bulk import (CSV + JSON) → `POST /medicines/admin/import-csv` + `POST /medicines/admin/import-json` — all imports go to admin review queue
        ✅ Extended I18nService dictionary: 142 keys across AR/EN/UR
        ✅ EMERGENT_LLM_KEY now wired into NestJS .env

      FastAPI (legacy) - port 8001:
        ✅ NEW: Reverse proxy `/api/v2/*` → `http://localhost:8002/api/*` (httpx-based) — lets public Patient App reach NestJS via the existing ingress

      Frontend (Patient App) - completely rebuilt in /app/frontend (symlinked as /app/apps/patient):
        ✅ Modern Glassmorphism dark theme (BlurView + LinearGradient orbs + 8pt grid)
        ✅ Centralized i18n module with offline fallback + server-bundle merge (AR / EN / UR with RTL)
        ✅ Auth flow: Login, Register, Guest
        ✅ Tabs: Home, Search, Cart, Health Timeline, Profile (with cart badge, blur tab bar)
        ✅ Order tracking screen with state-machine timeline + 5s polling fallback
        ✅ Emergency screen one-tap trigger
        ✅ Product detail with alternatives
        ✅ States: every screen has Loading / Empty / Error
        ✅ Language picker in profile (AR/EN/UR) with persistence + RTL toggle

      Admin Web (admin-web) - port 3001:
        ✅ NEW: /dashboard/providers page — approval queue + admin-assisted creation modal
        ✅ NEW: /dashboard/bulk-import page — CSV/JSON upload with sample-data button + auto-approve toggle + result viewer

      End-to-end verified via curl (auth → providers → medicines → order create → state transitions). Patient App loads in mobile viewport showing Arabic RTL Glassmorphism UI.

      Need backend testing for the NEW NestJS endpoints via the FastAPI proxy at `/api/v2`:
        1. Providers: POST /api/v2/providers/apply, POST /api/v2/providers/admin/create, GET /api/v2/providers/admin/pending, POST /api/v2/providers/{id}/approve, POST /api/v2/providers/{id}/reject, GET /api/v2/providers?type=pharmacy
        2. Medicines bulk import: POST /api/v2/medicines/admin/import-json, POST /api/v2/medicines/admin/import-csv, GET /api/v2/medicines/admin/pending-review
        3. Seeds present: GET /api/v2/medicines (>=25 items), GET /api/v2/providers?type=pharmacy (>=3), GET /api/v2/providers?type=doctor (>=3)
        4. Order end-to-end: login as patient (+966509999999 / Test@123) → POST /api/v2/orders/create → confirm state transitions in order.state_history
        5. i18n: GET /api/v2/i18n?lang=ar should return >=140 keys
        6. Emergency: POST /api/v2/emergency/trigger after login

      Admin credentials: +966500000000 / Admin@123 | Patient: +966509999999 / Test@123
