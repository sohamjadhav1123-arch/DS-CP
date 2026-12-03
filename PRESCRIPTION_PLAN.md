# SmartER Prescription Management: Stage-wise prompts for Antigravity

## How to use

1. Save this file as `PRESCRIPTION_PLAN.md` in your project root (next to `CMakeLists.txt`).
2. Paste **one stage prompt at a time**, in order.
3. After each stage, read the report, try the app yourself, then commit before pasting the next one.
4. If a build or test fails, paste the **Fix prompt** at the end. Don't move on.

---

# SHARED SPEC (the agent reads this before every stage)

## Project facts (verify against the code before changing anything)

- C++17 backend (`cpp-httplib`, `nlohmann/json`), SQLite, React + TypeScript frontend.
- Flow: `AppContext.tsx` → `services/api.ts` → `ApiRoutes::dispatch` → `SmartERSystem` → data structures + `DatabaseManager`.
- Custom structures: `EmergencyQueue` (min-heap), `PatientRegistry` (hash table), `PatientBST`, `VisitHistory` (one singly linked list for all visits).
- Visit status integers: Waiting=0, InTreatment=1, Admitted=2, Discharged=3.
- CORS allows GET, POST, PATCH, DELETE, OPTIONS. There is no PUT.
- Login and roles currently exist only in the frontend (`frontend/src/auth/`).

## Global rules

- Do ONLY the stage asked for. Then stop and wait.
- Do not replace C++, SQLite or any custom data structure. No `std::priority_queue`.
- Follow existing naming, response format (`makeSuccess` / `makeError`) and UI styling. Do not redesign the site.
- No new npm packages. Ask before adding any dependency not listed here.
- Use prepared statements only. Check every database result. Use transactions for multi-step writes.
- Never delete or rewrite existing database data. Schema changes are additive.
- Never weaken or delete an existing test to make it pass. If a test conflicts with a new rule, explain it and ask.
- Do not claim something works unless you ran it. Say what you could not verify.
- Never commit or push; I do that.

End every stage with: what changed, files modified, files created, important functions, how frontend and backend communicate, build and test output, what I should click to check it, and anything unfinished.

## Agreed decisions

**Roles**

| Action | Admin | Doctor | Triage Nurse | Receptionist |
|---|---|---|---|---|
| Serve patient | NO | Yes (own hospital) | No | No |
| Change visit status | NO | Yes (own hospital) | No | No |
| Create/edit/finalise/revise/cancel prescription | No | Only the doctor who served that visit | No | No |
| View finalised prescription | No | Doctors of that hospital | Yes (own hospital) | No |
| View draft | No | Only the serving doctor | No | No |
| Manage staff | Yes | No | No | No |

All other existing permissions stay as they are in `permissions.ts`.

**Demo accounts** (password `demo`, stored hashed): `admin` (all hospitals); `nurse`, `doctor`, `reception` (101); `nurse2`, `doctor2` (Dr. Neha Kapoor), `reception2` (Pooja Shinde) (102). Keep the existing names for existing accounts.

**Visit status** (separate from prescription status)

- UI label for Discharged is "Treatment Completed". Stored value stays 3.
- Queued Waiting visit → In Treatment happens ONLY through Serve. It cannot be changed manually.
- In Treatment → Admitted or Treatment Completed. Admitted → Treatment Completed. No backward moves.
- A visit recorded without joining the queue may be moved Waiting → In Treatment manually by a doctor. It gets no prescription because it was never served.
- Finalising a prescription NEVER changes visit status.
- Treatment may be completed with no prescription or only a draft (show a warning). The doctor can still finalise afterwards.

**Prescription status**

- Stored: `DRAFT`, `FINALIZED`, `REVISED` (an old version that has been superseded), `CANCELLED`. `NOT_PRESCRIBED` means no record.
- At most one DRAFT and one FINALIZED record per visit.
- Finalised records are never edited. A revision needs a reason and creates a new linked DRAFT with a fresh signature required. The old version stays current until the new one is finalised, then becomes REVISED.
- Cancelling needs a reason. Cancelling a revision draft leaves the current finalised version in place. Cancelling the current finalised version also cancels any pending revision draft. A new prescription may be created after cancellation.

**Visit-level display state**, in this order: current FINALIZED with a previous version → REVISED; current FINALIZED → FINALIZED; else a DRAFT → DRAFT; else a cancelled record → CANCELLED; else NOT_PRESCRIBED.

**Other**

- A patient who has any prescription record cannot be deleted (clear 409 error).
- It is an "electronic signature / acknowledgement", never described as a legally recognised digital signature.
- No suggested doses, no automatic prescribing.
- Existing endpoints not listed as protected stay open. Document this as a limitation.

---

# STAGE 0: Baseline (no code changes)

```text
Read PRESCRIPTION_PLAN.md fully, then inspect the whole project. Do Stage 0 only. Do not change any source code.

1. Check the "Project facts" against the code and list anything that is different.
2. Build the backend and run all existing tests with ctest. Build the frontend with npm run build.
3. Copy data/smarter.db (if present) to a timestamped backup and tell me where it is.
4. Tell me the git status and give me the command to create a branch called feature/prescriptions.
5. Report the baseline results. These are what later stages must not break.

Stop after the report.
```

# STAGE 1: Fix existing bugs

```text
Read PRESCRIPTION_PLAN.md. Do Stage 1 only. For each bug, first write a test that fails, then fix it.

Bug 1 - wrong visit served. SmartERSystem::serveNextEmergencyPatient marks the patient's latest Waiting visit, which can be a non-queue visit. Match the visit by hospitalId + patientId + the served entry's arrivalSequence instead. Return the exact visitId from serve, and include visitId in the serve-next API response. Do not change heap ordering. If the database update fails, put the entry back in the heap and return an error. Apply the same exact matching in updateEmergencyTriage.

Bug 2 - a served patient can reappear in the queue after restart. Confirm Bug 1's fix resolves it with a restart test. If my existing database already has inconsistent rows, report them; do not change them.

Bug 3 - non-queue visit IDs use unseeded std::rand() and collide after restart. Use the persisted visit counter in the same VIS-{hospital}-{patient}-{n} format.

Bug 4 - status changes are unrestricted, so completing a queued Waiting visit leaves it in the heap. Enforce the visit status transitions from the spec in the API layer and return a clear 409 error. In VisitsPage show only the allowed next statuses.

Bug 5 - the diagnosis typed in Update Status is never sent. Accept an optional "diagnosis" in the status PATCH, persist it in SQLite and in VisitHistory, and send it from the frontend.

Also show "Treatment Completed" wherever the UI shows Discharged for a visit (badges, filters, dashboard cards, reports). Keep stored values unchanged.

Run all tests and the frontend build, report, and stop.
```

# STAGE 2: Real login and permissions

```text
Read PRESCRIPTION_PLAN.md. Do Stage 2 only.

Backend
- Add a staff table (staff_id, username unique, name, role, hospital_id nullable, password_hash, salt, disabled). Bump schema_version to 2. Keep current staff_id values for existing seeded accounts.
- Add AuthService (.h/.cpp). Hash passwords with salted PBKDF2-HMAC-SHA256 using a small self-contained header in include/third_party. Verify it against published test vectors. Generate salts and session tokens from std::random_device.
- Sessions live in memory with an expiry; a restart means logging in again.
- Seed the demo accounts from the spec when each username is missing, including doctor2 and reception2.
- Endpoints: POST /api/v1/auth/login, POST /api/v1/auth/logout, GET /api/v1/auth/me, GET and POST /api/v1/staff, PATCH /api/v1/staff/{id} (enable/disable). Staff endpoints are Admin only. Disabling an account ends its sessions. Never return hashes.
- Protect with Authorization: Bearer: queue/serve-next and visit status PATCH, Doctor only and only for the doctor's own hospital. Admin must get 403. Return 401 when not logged in, 403 when not allowed.
- Add new source files to CMakeLists.txt.

Frontend
- Make authService call the backend, keeping AuthContext's interface where possible. Send the token on every request. On 401, log out and go to the login page. Remove the old localStorage staff passwords.
- Update StaffPage and the LoginPage quick role switch (include doctor2 and reception2).
- In permissions.ts remove Admin from queue:serveNext and visits:update. Make sure BOTH Serve buttons (EmergencyQueuePage and the dashboard EmergencyQueueTable) are hidden for Admin.

Update test_api_server so it logs in for the protected routes, without removing assertions. Add tests for wrong password, disabled account, Admin serving (403), and a doctor of 101 serving 102 (403). Tell me which staff accounts I must re-create if I had added any in the browser.

Run all tests and the build, report, and stop.
```

# STAGE 3: Prescription database and API

```text
Read PRESCRIPTION_PLAN.md. Do Stage 3 only (backend, no UI).

Tables (additive):
- visit_assignments(visit_id PK -> visits ON DELETE CASCADE, doctor_id -> staff, served_at)
- prescriptions(prescription_id PK, visit_id -> visits ON DELETE RESTRICT, hospital_id, patient_id, patient_name, doctor_id -> staff, doctor_name, version, status, diagnosis, signature_data, signed_at, finalized_at, created_at, updated_at, previous_prescription_id -> prescriptions, revision_reason, cancel_reason)
- prescription_medicines(id PK, prescription_id -> prescriptions ON DELETE CASCADE, position, medicine_name, dosage, frequency, duration, instructions)
- CHECK on status, and partial unique indexes: one DRAFT per visit, one FINALIZED per visit.

Serving must write the status change and the visit_assignments row in one transaction.

Code: Prescription.hpp (models), PrescriptionService (.h/.cpp: SQL, rules, versioning), PrescriptionRoutes.cpp (HTTP), MedicineCatalogue.hpp (about 25 common generic medicine names with form, no doses or advice). Keep ApiRoutes changes minimal.

Endpoints (under /api/v1, all require login):
- GET /medicines
- GET /hospitals/{h}/prescription-summary : visitId, display state, and whether the caller may view/edit. Must contain no clinical content.
- GET /hospitals/{h}/visits/{v}/prescriptions : role-filtered. Nurses get only the current finalised version. Doctors get history; drafts only if they served the visit.
- POST /hospitals/{h}/visits/{v}/prescriptions : create draft
- PATCH /hospitals/{h}/prescriptions/{id} : edit draft only
- POST /hospitals/{h}/prescriptions/{id}/finalize
- POST /hospitals/{h}/prescriptions/{id}/revise (reason required)
- POST /hospitals/{h}/prescriptions/{id}/cancel (reason required)

Rules:
- The server takes patient, hospital, visit, doctor and timestamps from the database and session. Ignore any such values sent by the client.
- A draft may be incomplete. Finalise requires diagnosis, at least one medicine with every field filled, and a signature.
- Signature must be a data:image/png;base64 string, size limited (about 200 KB). Limit text lengths and medicine count.
- Finalise and revision supersede happen in one transaction.
- Block patient deletion with 409 if any prescription exists, before removing anything from memory structures.
- Return 503 if the database is unavailable.

Write tests/test_prescriptions.cpp and register it in CMake. Cover every role against every endpoint, cross-hospital access, a second doctor who did not serve the visit, drafts hidden from nurses, editing a finalised record, revision, cancellation, two visits of one patient, persistence after restart, and that finalising leaves visit status In Treatment.

Run all tests, report with example requests and responses, and stop.
```

# STAGE 4: Doctor's prescription screen and signature

```text
Read PRESCRIPTION_PLAN.md. Do Stage 4 only. This screen must feel smooth and reliable.

Opening
- When AppContext.serveNext succeeds, open the prescription panel for the returned visitId, so both Serve buttons behave the same. Never pick the latest patient or visit by guesswork.
- A large side panel or modal mounted in the dashboard layout, matching SmartER styling and dark mode, usable on small screens.
- The doctor can close it and reopen with "Prescribe" or "Continue Draft" in Visit History (only for visits they served).

Form
- Read-only header: patient name, patient ID, hospital ID, visit ID, doctor name, doctor ID, date and time.
- Show Visit Status and Prescription Status as two separate labelled badges.
- Diagnosis textarea.
- Medicine rows: searchable catalogue dropdown that works by mouse and keyboard, dosage, frequency (Once/Twice/Thrice daily/Custom), duration, instructions (Before food/After food/As directed/Custom). Add and remove rows. Custom reveals a text box.
- Field-level validation messages; scroll to the first error.

Signature pad (components/prescription/SignaturePad.tsx, plain canvas)
- Use Pointer Events with setPointerCapture so mouse and touchpad click-drag work and strokes don't break when leaving the canvas.
- CSS touch-action: none. Scale for devicePixelRatio so lines are sharp and drawn exactly under the cursor.
- Smooth lines using quadratic curves through midpoints.
- Keep strokes in memory so resizing or re-rendering never wipes the signature.
- Buttons: Clear, Redraw, and a preview.
- Reject empty or tiny scribbles (a single dot).
- Export a trimmed PNG with dark ink on white, within the size limit, readable in both themes.
- Opening a saved draft shows the saved signature with a Redraw option.
- Label it "Electronic signature / acknowledgement".

Actions
- Save Draft and Finalise. Finalise shows: "Are you sure you want to finalise this prescription? Once finalised, it cannot be directly edited."
- Disable buttons and show a spinner while saving. Prevent double submission.
- Success and error toasts using the existing toast system. On failure, keep everything the doctor typed.
- The 5-second polling must never reset the form.
- Warn before closing, pressing Escape, clicking the backdrop, switching hospital or logging out with unsaved changes.
- After finalising, show the read-only view.

Run the frontend build, test the flow in the browser, report with screenshots if you can, and stop.
```

# STAGE 5: Nurse view and history column

```text
Read PRESCRIPTION_PLAN.md. Do Stage 5 only.

- Add a "Prescription" column to VisitsPage using prescription-summary. Nurse labels: Not Prescribed / Not Finalised / View Prescription / View Latest Version / Prescription Cancelled.
- Show the same state in the patient record pop-ups (PatientsPage and RecentPatientsTable) only for roles allowed to view.
- PrescriptionView (read-only): patient details, visit ID, doctor name and ID, date and time, diagnosis, medicine table, saved signature, and Visit Status and Prescription Status shown separately.
- Never show "Undergoing Treatment" or any treatment wording based on a prescription. Visit labels come only from visit status.
- Admin and Receptionist see no prescription content and the UI must not call endpoints that would return 403.
- Loading, empty, error and retry states.

Verify as nurse and nurse2 that each sees only their own hospital, and that a draft's content never appears in any network response to a nurse. Report and stop.
```

# STAGE 6: Revision and cancellation screens

```text
Read PRESCRIPTION_PLAN.md. Do Stage 6 only.

- For the serving doctor: "Revise" on a finalised prescription asks for a reason, then opens a new draft pre-filled with the old diagnosis and medicines but NO signature.
- "Cancel" asks for a reason and a confirmation.
- Doctors can view version history with version number, status, date and reason. Old versions are read-only.
- While a revision is still a draft, nurses keep seeing the previous finalised version.
- Warn when completing treatment with no prescription or only a draft, but allow it.

Test revise, finalise the revision, cancel a revision draft, cancel a finalised prescription, and create a new one afterwards. Report and stop.
```

# STAGE 7: Full testing and review

```text
Read PRESCRIPTION_PLAN.md. Do Stage 7 only.

Run all backend tests and the frontend build. Then verify each item and give a table with PASS/FAIL/NOT TESTED and the evidence:
1 Doctor serves highest priority patient. 2 Correct details in form. 3 Linked to correct visit. 4 Multiple medicines. 5 Save draft. 6 Draft hidden from nurse. 7 Reopen and edit draft. 8 Sign. 9 Finalise. 10 Nurse views it. 11 Nurse cannot modify. 12 Visit stays In Treatment after finalise. 13 Completing treatment changes only visit status. 14 Revision keeps old version. 15 Cancelled shown correctly. 16 Separate prescriptions per visit. 17 Hospitals separated. 18 Unauthorised requests rejected. 19 Emergency queue still works. 20 Registration and history still work.
Also: Admin cannot serve or change visit status (UI and API); doctor2 and reception2 work for hospital 102; data survives restart; signature drawing works with mouse and touchpad.

Run these on a copy of the database. Review the diff for security and error-handling problems. Update README with the feature, accounts, new endpoints and limitations (open endpoints, in-memory sessions, signature is not a legal digital signature, local demo only). Report and stop.
```

# FIX PROMPT (use whenever something breaks)

```text
Read PRESCRIPTION_PLAN.md. Do not start a new stage.
This is what went wrong: <paste the error, or what you clicked, what you expected and what happened>
Find the root cause first and explain it. Then make the smallest fix, add a test for it if possible, run all tests and the build, and report.
```
