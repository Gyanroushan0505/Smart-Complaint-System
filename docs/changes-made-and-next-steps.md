# Implementation notes

## Applied in this revision
- Removed emergency queue override request/approval endpoints, UI controls, query fields, and schema table.
- Priority + FCFS queue: High, Medium, Low, then oldest submission.
- Backend assignment guard prevents skipping the first eligible complaint and returns the requested warning text.
- Staff dropdown lists only staff with no unresolved assigned complaint; resolving a complaint makes the staff available again.
- Added admin complaint text search across visible row fields.
- Preserved the existing Weka Naive Bayes priority prediction and emergency-keyword safety rule.
- Existing complaint status history and feedback/rating persistence are retained.

## Important existing limitation
This codebase still stores one primary staff member per complaint (`complaints.assigned_staff_id`). True multiple-staff-per-complaint assignment has not been completed in this revision; it needs a join-table migration and coordinated changes to admin assignment, staff complaint listing, status permissions, and availability calculations. Do not treat this ZIP as satisfying that requirement yet.

## Build/test limitation
Maven is not installed in the execution environment, so a Maven WAR build and database integration test could not be run here. Run `mvn clean package` in your Java 17/Maven environment, then deploy the WAR to a Jakarta Servlet 6-compatible Tomcat and test with a backup database.

## Existing database migration
For an existing database, back it up first, then remove the obsolete override table:

```sql
DROP TABLE IF EXISTS complaint_override_requests;
```

Fresh installations should use `src/main/resources/schema.sql`.


## December 2026 update in this working copy
- Removed the Queue Position column and queue-number display from the admin complaints table. Backend still orders complaints by priority and submission time.
- Admin complaint table now visually separates priority tiers and only exposes the Assign control for the first unassigned complaint in the currently active tier. The API independently enforces the assignment gate.
- The assignment gate now keeps Medium locked while High complaints are unresolved, and Low locked while Medium complaints are unresolved. Resolved and Rejected are treated as closed states.
- Added organization type/name, building, department and location columns to the fresh-install SQL schema as the data foundation for non-hostel deployments.

## Not yet implemented / required before production
- Email OTP flows are NOT implemented in this ZIP. SMTP provider credentials and OTP request/verify endpoints plus UI verification steps are still required for registration, user login and admin login.
- The new organization-location columns are schema foundations only; registration and complaint forms/API still need to collect and persist these fields before this is a complete universal organization workflow.
- Run the ALTER TABLE statements below on an existing database (or create a fresh database from schema.sql). Back up the database first.
- Maven is not installed in this environment, so a WAR build and database integration test could not be run here.


## Email OTP Verification Added (Registration & Login)
- Added `EmailOtpService.java` using Jakarta Mail (`jakarta.mail-api` + `angus-mail` in `pom.xml`) and SHA-256 OTP hashes stored in the `email_otps` table (5-minute expiry, single-use).
- **Registration (`register.html` + `POST /api/register/send-otp` & `POST /api/register`)**: Account creation is blocked until a 6-digit OTP is sent to the user's email and verified.
- **Login (`html.html`, `admin-login.html` + `POST /api/login/send-otp` & `POST /api/login`)**: Verifies ID/email + password, sends a 6-digit OTP to the account's registered email, and creates the session only after OTP verification.
- Configure SMTP environment variables before running Tomcat:
  - `SMTP_HOST` (default: `smtp.gmail.com`)
  - `SMTP_PORT` (default: `587`)
  - `SMTP_USER` (your sender email address)
  - `SMTP_PASSWORD` (your 16-character Gmail App Password)
- Rebuild WAR with `mvn clean package` so `jakarta.mail-api` and `angus-mail` JARs are bundled into `WEB-INF/lib`.


## Multi-Laptop & External Email OTP Setup
- `EmailOtpService` sends OTPs to **any email address** entered during registration or stored on the user/admin account (so OTP can arrive on another person's mobile/email app) and validates SHA-256 OTP hashes in MySQL (`email_otps`), not tied to a single laptop browser.
- Added `CorsAndSessionFilter` (`/api/*`) and `GET /api/health` so frontends accessed from another laptop (over LAN IP or a deployed domain/Render URL) can communicate with `/api/*` and check database connectivity.
- To use from multiple laptops:
  1. Point `DB_URL` on every instance to the **same shared/reachable MySQL database** (not `localhost` from a second machine).
  2. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASSWORD` on the server hosting the backend.
  3. Open the app via the server's LAN IP (e.g., `http://<your-ip>:8080/smart-complaint`) or public/deployed URL instead of `localhost`.
