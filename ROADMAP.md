# HealthTracker Roadmap

This document tracks planned features, administrative tooling, and performance improvements for **HealthTracker**.

---

## Recently Completed

- Full-stack modernization (Spring Boot 3, Java 21, PostgreSQL + Flyway, React + TypeScript + Tailwind CSS v4, Docker Compose + Caddy HTTPS)
- Light / dark theme support (`System`, `Light`, `Dark`)
- Blood Pressure & Blood Sugar CRUD, monthly & continuous multi-year trend charts
- CSV Export & interactive CSV Import with column mapping, auto-detection, preview validation, and duplicate skipping

---

## Planned Features & Improvements

### 1. Doctor Visit Summary & Print View
A clean, shareable clinical summary designed to print or save as a PDF before appointments.
- **Selectable Timeframes:** 30-day, 60-day, 90-day, or custom date range.
- **At-a-Glance Metrics:** Period averages, min/max ranges, reading counts, and clinical category breakdowns (e.g., Normal vs. Elevated vs. Stage 1/2 Hypertension; Fasting vs. Post-meal Glucose targets).
- **Compact Readings Log & Notes:** Clean summary table highlighting flagged/out-of-range readings and relevant user notes.
- **Print-First Styling:** Dedicated `@media print` stylesheet (forces crisp light-mode contrast, hides navigation/action buttons, and avoids awkward page splits).

---

### 2. Password Reset
Secure recovery for forgotten passwords without exposing account existence.
- **Self-Service Reset Flow:** "Forgot Password" link on `/login` that generates a short-lived (e.g., 30-minute), cryptographically random, single-use reset token (stored hashed in PostgreSQL).
- **Configurable Email (SMTP):** Environment-driven SMTP settings (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `APP_BASE_URL`) supporting providers like Resend, Postmark, Mailgun, or Gmail App Passwords.
- **Security Safeguards:** Generic confirmation messaging (prevents email enumeration), rate limiting on reset requests, and automatic invalidation of existing tokens once used.

---

### 3. Admin Tooling & Account Governance
Lightweight administrative capabilities tailored for a self-hosted personal or family deployment.
- **Role Support (`USER` / `ADMIN`):** Add a `role` column via Flyway migration and support designating an admin account cleanly via environment variable or first-user bootstrap.
- **Registration Controls:**
  - `ALLOW_REGISTRATION` toggle (disable public signups once personal/family accounts exist; hides/disables `/register` in the UI and returns `403` on the backend).
  - Optional **Invite Codes** so an admin can generate single-use signup links when registration is closed.
- **Admin Dashboard (`/admin`):**
  - **User Management:** View registered users (email, created date, last active, reading counts), lock/disable accounts, delete accounts, and generate one-time password reset links (works even if SMTP isn't configured).
  - **System Status & Diagnostics:** Database connectivity, total record counts, app version/build info, and registration status.
  - **Security Audit Log:** Lightweight log of key events (failed logins, password resets, registration attempts, admin actions).
- **Emergency Droplet CLI Recovery:** A documented `docker compose exec` / Spring CLI command to reset any user's password or promote an admin directly from the server if locked out.

---

### 4. Expanded Health Tracking (Medication, Weight, Height & Exercise)
Broaden HealthTracker beyond vitals to give richer context around blood pressure and blood sugar trends.
- **Height & Weight Tracking (with BMI):**
  - **Height on Profile:** Add height to user profile settings with Imperial (`ft/in`) and Metric (`cm`) unit preferences.
  - **Weight Log:** Track weight entries (`lbs` / `kg`) over time with automatic BMI calculation, trend chart, summary stats, and CSV import/export.
- **Medication Tracking:**
  - Maintain a list of active and past medications (name, dosage, frequency/schedule, start & end dates, prescribing notes).
  - Optional daily dose/adherence check-ins.
  - **Chart Annotations:** Optionally overlay medication start/dosage-change markers on Blood Pressure and Blood Sugar charts to visualize effectiveness.
- **Exercise Tracking:**
  - Log workouts (activity type, date/time, duration, intensity, optional distance/calories, and notes).
  - Weekly/monthly active-minute totals and trend charts alongside vitals.

---

### 5. Performance, CI & Operational Polish
- **Frontend Code-Splitting:** Lazy-load page routes and heavy Recharts chart views using `React.lazy` + `Suspense` (and manual chunking in Vite) to cut the initial JS bundle size (~768 kB today) and speed up first load on mobile.
- **Automated CI (GitHub Actions):** Run `./mvnw clean test` and `npm run lint && npm run build` automatically on every push and pull request.
- **Production Operations (Droplet):** Verify nightly `pg_dump` backups, DigitalOcean Cloud Firewall rules, and Ubuntu `unattended-upgrades`.
