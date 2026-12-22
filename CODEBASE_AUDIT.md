# HealthTracker Codebase Audit & Modernization Plan

**Audit Date:** December 20, 2026  
**Repository:** `/home/james/JavaProjects/healthtracker`  
**Scope:** Full-stack audit (Spring Boot backend, React frontend, Angular reference frontend, Docker/deployment readiness). No existing code was modified during this audit.

---

## 1. Executive Summary

HealthTracker is a personal health tracking web application (Blood Pressure and Blood Sugar/Glucose readings with monthly average charts) built with a **Spring Boot 3.3.4 / Java 17 / PostgreSQL** backend and two frontends:

1. **Angular (`angular-frontend/HealthTraker`)**: Feature-complete original frontend (7 views: login, registration, profile, BP table/chart, create BP, glucose table/chart, create glucose), but built on EOL Angular 11/12 with hardcoded credentials and broken production config.
2. **React (`react-client/healthtracker`)**: An early proof-of-concept skeleton (~10% complete) using deprecated Create React App (`react-scripts`), containing runtime bugs, hardcoded dummy/personal data, and no backend integration yet.

### Top Takeaways
- **Do not deploy publicly as-is.** There are critical security issues (hardcoded database/API credentials in git, committed private TLS keys, plaintext/client-side password handling, and zero per-user authorization allowing anyone to read or write any user's health data).
- **Several backend bugs will break at startup or runtime** under Spring Boot 3 / Hibernate 6 (most notably `@Modifying` on `SELECT` queries, multiple unnamed `@JsonManagedReference` annotations, and `Dockerfile` still targeting `openjdk:8`).
- **Migrating cleanly to React** is the right call — it is best done by rebuilding the React app on **Vite + React 18/19** (ideally TypeScript) rather than extending the broken CRA scaffold, using the Angular app purely as a feature checklist before archiving/removing it.
- **Docker Compose + low/no-cost hosting** is very achievable ($0–$6/month depending on whether you prefer a free-tier PaaS split, an Oracle Cloud Always-Free VM, a $4–$5/mo VPS, or a home server with Cloudflare Tunnel).

---

## 2. Critical Issues (Must Fix Before Deployment)

### 2.1 Security & Privacy Vulnerabilities

| Severity | Area | Finding | Location |
|---|---|---|---|
| **Critical** | Hardcoded Secrets | PostgreSQL credentials (`thedoc` / `$2gvaeKGFcK&#iyH`) and PKCS12 keystore password (`P@ssw0rd`) are committed in plain text. | `src/main/resources/application.yaml` (L7, L15–L16) |
| **Critical** | Hardcoded API Credentials | Spring Security Basic Auth credentials (`admin` / `{noop}rHk#Uov3L^KL0get`) are hardcoded in backend Java AND exposed in client-side Angular services. | `src/main/java/com/example/SecurityConfig.java` (L31–L34), `angular-frontend/.../services/*.ts` |
| **Critical** | Committed Private Keys | TLS keystore and private key are tracked in the repo. | `src/main/resources/keystore/healthtrakerback.p12`, `angular-frontend/HealthTraker/certs/localhost.key` |
| **Critical** | Broken Auth & IDOR | Spring Security only validates the shared `admin` account, not individual app users. Any authenticated client can call `GET /api/getUsers`, `GET /api/getBP`, `GET /api/getGlucoseReading`, or pass any `userId` to read/create another user's medical readings. | `SecurityConfig.java`, `UserController.java`, `BloodPressureReadingController.java`, `GlucoseReadingController.java` |
| **Critical** | Weak Password Handling | Passwords are hashed client-side in Angular using fast `SHA-512(password + email)` and stored/compared verbatim via `.equals()` on the server. Server should hash with **BCrypt** or **Argon2** via Spring Security `PasswordEncoder`. | `UserService.java` (L18, L34), `login.component.ts` (L36–L38) |
| **High** | Password & PII Logging | `UserController.getUserByEmail()` calls `System.out.println(user)`, and `User.toString()` includes `userPassword` and triggers lazy-loaded collections. | `UserController.java` (L35), `User.java` (L176–L181) |
| **High** | Hardcoded PII in React | Personal info (name, email, DOB, blood type) is hardcoded directly into a React component. | `react-client/healthtracker/src/react-views/user/user-profile.js` (L9–L12) |
| **Medium** | Hardcoded CORS | `ConfigCtrl` hardcodes `Access-Control-Allow-Origin: https://localhost:4200` and only allows `POST, GET`. This blocks React (`localhost:3000`/`5173`) and any deployed domain, and blocks `PUT`/`PATCH`/`DELETE`. | `src/main/java/com/example/ConfigCtrl.java` (L25–L26) |

> **Note on Git History:** Once secrets are rotated and moved to environment variables, any credentials previously committed to git history (`application.yaml`, `SecurityConfig.java`, Angular services, private keys) should be treated as compromised and rotated/replaced.

---

### 2.2 Backend Bugs (Spring Boot 3 / Hibernate 6)

1. **`@Modifying` on `SELECT` queries (Runtime/Startup Failure)**
   - **Files:** `BloodPressureReadingDao.java` (L27, L36, L47, L68, L79, L101, L112) and `GlucoseReadingDao.java` (L22).
   - **Issue:** Every native `SELECT` query is annotated with `@Modifying`, which tells Spring Data JPA to run `executeUpdate()` (only valid for `INSERT`/`UPDATE`/`DELETE` returning `void` or `int`). Under Spring Boot 3 / Spring Data JPA 3, this fails when returning `List<...>`.
   - **Fix:** Remove `@Modifying` from all `SELECT` queries.

2. **Native Monthly Average Queries Return 2 Columns into `List<Integer>` & Miss `ORDER BY`**
   - **Files:** `BloodPressureReadingDao.java` (L40–L128), `GlucoseReadingDao.java` (L26–L31).
   - **Issue:**
     - Each query selects **two columns** (`avg_*` and `m.month`), yet the Java signature expects `List<Integer>`. In addition, PostgreSQL `floor(avg(...))` returns `numeric` (`BigDecimal`), not `int`.
     - The three year-filtered queries (`monSysAverage(userid, year)`, `monDiaAverage(userid, year)`, `monHeartRateAverage(userid, year)`) omit `ORDER BY m.month` on the outer `SELECT`, so months can return out of order.
     - Typo in method name: `monHearRateAverage` (line 110).
   - **Fix:** Select only `CAST(COALESCE(FLOOR(AVG(...)), 0) AS INTEGER)` (or return a clean DTO/projection with `{month, avgSystolic, avgDiastolic, avgHeartRate}` in **1 query instead of 3 separate queries**!), and always `ORDER BY m.month`.

3. **Multiple Unnamed `@JsonManagedReference` Annotations on `User`**
   - **File:** `User.java` (L53, L57, L61).
   - **Issue:** `glucoseReadings`, `bloodPressureReadings`, and `exerciseEntries` all use `@JsonManagedReference` with the default name (`defaultReference`). Jackson throws `IllegalArgumentException: Multiple managed/back reference properties with name 'defaultReference'` when serializing/deserializing.
   - **Fix:** Replace entity serialization altogether with explicit **Request/Response DTOs** (best practice), or give each pair a unique name (`@JsonManagedReference("user-bp")`, etc.).

4. **Missing `BloodType.setBloodTypeId()` Breaks Deserialization**
   - **File:** `BloodType.java` (L55–L65).
   - **Issue:** `getBloodTypeId()` exists, but there is no `setBloodTypeId(int)` setter, preventing Jackson from setting `bloodTypeId` when a client submits a `bloodTypeHolder` object during registration.

5. **Fragile JSON Parsing in `BloodPressureReadingController`**
   - **File:** `BloodPressureReadingController.java` (L37–L44, L51–L59).
   - **Issue:** Uses raw `ObjectNode`, calls `.toString()` (which includes literal JSON quotes like `"\"John\""`) instead of `.asText()`, has no null-safety checks, and sets unused `firstName`/`lastName`.
   - **Fix:** Use standard RESTful `GET` query params (e.g., `GET /api/bp-readings?year=2026`) and resolve the user from the authenticated security context instead of trusting a user object in the request body.

6. **Deprecated / Broken `SecurityConfig` Patterns**
   - **File:** `SecurityConfig.java` (L20–L35).
   - **Issue:** Uses deprecated `authorizeRequests(...)` (replaced by `authorizeHttpRequests(...)` in Spring Security 6) and legacy `@Autowired configureGlobal(AuthenticationManagerBuilder)`. Also permits `/login` even though no `/login` endpoint exists.

7. **Broken Backend `Dockerfile`**
   - **File:** `Dockerfile` (L1).
   - **Issue:** Specifies `FROM openjdk:8` (deprecated image AND incompatible with `pom.xml`'s Java 17 + Spring Boot 3.3.4). Also assumes `target/healthtraker-docker.jar` was pre-built locally instead of using a multi-stage Docker build.

8. **Invalid JPA Property Prefix & Unsafe `ddl-auto: update`**
   - **File:** `src/main/resources/application.yaml` (L19–L25).
   - **Issue:** `spring.jpa.properties.temp.use_jdbc_metadata_defaults` is missing the `hibernate.` prefix (`spring.jpa.properties.hibernate.temp...`). Also `ddl-auto: update` is fine for quick prototyping, but production should use **Flyway** or **Liquibase** migrations (which also solves seeding the `bloodtypes` table!).

9. **Primitive `int` IDs & `java.sql.Date`**
   - **Files:** All JPA entities (`User`, `BloodPressureReading`, `GlucoseReading`, `BloodType`, `ExerciseEntry`).
   - **Issue:**
     - Entity IDs are primitive `int` (and Angular sends `-1` for new records). Under Hibernate 6, non-zero IDs can cause `save()` to attempt an `UPDATE`/`merge` instead of `INSERT`. Use `Long` or `Integer` (nullable, `null` for new records).
     - `java.sql.Date` is legacy and prone to UTC/local timezone off-by-one shifts. Use `java.time.LocalDate` (or `LocalDateTime`/`OffsetDateTime` if tracking morning vs. evening readings).

---

## 3. Backend Architecture & Feature Improvements

Beyond fixing the bugs above, these improvements will make the backend clean, maintainable, and production-ready:

1. **Proper Per-User Authentication & Authorization**
   - Implement real auth using **Spring Security + BCrypt (`BCryptPasswordEncoder`)** with either:
     - **Stateless JWT** (stored in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie — safer than `localStorage`/`sessionStorage`), OR
     - **Stateful Spring Session / Cookie-based sessions** (simple, easy revocation, works seamlessly when React & Spring Boot share an origin via reverse proxy).
   - Derive the current user from `Authentication` / `@AuthenticationPrincipal` on every endpoint so users can only access/modify their own data.
   - Remove unsafe global dump endpoints (`GET /api/getUsers`, `GET /api/getBP`, `GET /api/getGlucoseReading`).

2. **RESTful API Redesign + DTOs + Input Validation**
   - Add `spring-boot-starter-validation` (`@Valid`, `@Email`, `@NotBlank`, `@Min`, `@Max`, `@NotNull`).
   - Add a `@RestControllerAdvice` global exception handler returning proper HTTP status codes (`400`, `401`, `403`, `404`, `409` for duplicate email) instead of returning `null` with `200 OK`.
   - Complete CRUD operations (currently **no Edit or Delete** exists for BP readings, glucose readings, or user profile!):
     - `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
     - `GET /api/blood-types`
     - `GET /api/users/me`, `PUT /api/users/me`
     - `GET /api/bp-readings?year=2026`, `POST /api/bp-readings`, `PUT /api/bp-readings/{id}`, `DELETE /api/bp-readings/{id}`, `GET /api/bp-readings/averages?year=2026`
     - `GET /api/glucose-readings?year=2026`, `POST /api/glucose-readings`, `PUT /api/glucose-readings/{id}`, `DELETE /api/glucose-readings/{id}`, `GET /api/glucose-readings/averages?year=2026`
   - Notice Glucose readings currently lack year-filtering (`monSugarAverage` averages all years together into one Jan–Dec chart!). Adding `?year=` parity fixes that.

3. **Database Migrations & Reference Data Seeding**
   - Add **Flyway** (`flyway-core` + `flyway-database-postgresql`) to version-control schema creation and automatically seed the 8 standard blood types (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`) on fresh databases (critical for Docker Compose!).

4. **Clean Up Incomplete Models**
   - `ExerciseEntry.java` (missing getters/setters/constructors, unused) and `FoodEntry.java` (empty class) are unfinished placeholders. Either remove them until needed or keep them clearly scoped for a future phase.

5. **Observability & Testing**
   - Add `spring-boot-starter-actuator` with `/actuator/health` for Docker Compose and cloud platform health checks.
   - Add unit tests (Mockito) and slice/integration tests (`@WebMvcTest`, `@DataJpaTest` with H2 or Testcontainers) — currently `HealthTrakerApplicationTests.contextLoads()` is the only test and requires a live local PostgreSQL instance.

6. **SSL Termination Strategy**
   - Disable self-signed HTTPS inside Spring Boot (`server.ssl.enabled: false`) in Docker/cloud deployments. Let the reverse proxy (Caddy/Nginx) or cloud platform (Render/Fly/Cloudflare) handle real Let's Encrypt TLS certificates automatically.

---

## 4. React Frontend Audit & Angular Parity Gap

### 4.1 Current State of `react-client/healthtracker`
The React project is currently a very early prototype and **does not work cleanly as-is**:

- **Deprecated Tooling:** Uses `react-scripts@5.0.1` (Create React App), which is officially deprecated/unmaintained and suffers from slow builds and dependency vulnerabilities.
- **Broken Existing Components:**
  - `src/react-views/table/table.js`: References `this.headers` (undefined; crashes immediately on `Object.keys(this.headers)`), omits `return` inside `.map()` so `<td>` cells never render, renders a bare `<tbody>` with no `<table>` wrapper, and caches `this.props.data` on an instance property so updates don't re-render.
  - `src/react-views/blood-pressure/BPReadingsTable.js`: Uses class inheritance (`class BPReadingsTable extends Table`, a React anti-pattern), passes `headers={[]}`, and uses hardcoded dummy user data instead of BP fields.
  - `src/react-views/user/user-profile.js`: Hardcoded personal info (name, email, DOB, blood type).
  - `src/App.js` & `src/App.css`: Unused imports (`logo`, misspelled `BloocPressureTable`), and an empty `<header className="App-header">` styled with `min-height: 100vh` that pushes the page content off-screen.
  - `src/App.test.js`: Default CRA test looking for `"learn react"` fails immediately.
  - `public/index.html`: Still titled `"React App"`.

### 4.2 Feature Parity Checklist (Angular → React)

| Feature | In Angular? | In React? | Notes / Recommended Enhancements |
|---|---|---|---|
| Login & Logout | Yes (`login`) | No | Add error feedback (Angular had `// TO DO: failed login`), proper auth context, and protected routes |
| User Registration | Yes (`register`) | No | Load blood types from `/api/blood-types`, add client-side form validation |
| User Profile View | Yes (`profile`) | Hardcoded | Load dynamically from `/api/users/me`; add ability to edit profile & change password |
| Blood Pressure Table | Yes (`bp`) | Broken stub | Sortable, paginated table + **add year selector dropdown** (Angular hardcoded current year) + edit/delete actions |
| Blood Pressure Monthly Chart | Yes (`bp`) | No | Line chart for Systolic, Diastolic, Heart Rate by month |
| Add Blood Pressure Reading | Yes (`newBP`) | No | Form/modal with validation (and optional time-of-day/notes) |
| Blood Sugar Table | Yes (`sugar`) | No | Sortable, paginated table with Yes/No badges + year selector + edit/delete actions |
| Blood Sugar Monthly Chart | Yes (`sugar`) | No | Monthly average glucose line chart (filtered by year) |
| Add Blood Sugar Reading | Yes (`newSugar`) | No | Form/modal for reading date, glucose value, before meal, too much/not enough food |
| Responsive Navigation Bar | No (buttons only) | No | Persistent top/side nav bar with mobile support |
| CSV Export / Doctor Summary | No | No | *Optional nice-to-have* for sharing readings with a doctor |

### 4.3 Recommended Modern React Stack
Instead of patching the deprecated CRA scaffold, replace `react-client/healthtracker` with a clean **`frontend/`** directory built with:
- **Vite** + **React 18 or 19** + **TypeScript** (or JavaScript if you strongly prefer JS, though TS catches API contract bugs early)
- **Routing:** `react-router-dom` (v6/v7) with protected route wrapper
- **Styling / UI:** Tailwind CSS (optionally with shadcn/ui) OR MUI (Material UI, closest visually to the original Angular Material)
- **Charts:** `recharts` (very React-friendly) or `chart.js` + `react-chartjs-2` (familiar from Angular)
- **Data Fetching:** `@tanstack/react-query` (or lightweight `fetch` wrapper) with relative `/api/...` base URLs so Vite dev proxy and Nginx/Caddy prod proxy work seamlessly with zero CORS issues.

### 4.4 Retiring Angular & Cleaning Up Repo Hygiene
- **Angular:** Once React is chosen as the path forward, archive `angular-frontend/` (e.g., tag the current commit as `archive/angular-v1`) and remove it from `main` to eliminate 100+ outdated npm packages and committed dev certs.
- **`.gitignore`:** Currently missing `target/`, `node_modules/`, `.idea/`, `.env`, `*.p12`, `*.key`, `dist/`, `build/`.
- **Uncommitted Local Changes:** There are currently **24 modified tracked files** and untracked directories (`react-client/`, `target/`, `.mvn/`, `mvnw`) in your working tree from an in-progress Spring Boot 3 upgrade and year-filtering work. Recommend committing a clean checkpoint or branching before major refactoring.
- **Folder Layout & Naming:** Standardize spelling (`HealthTraker` → `HealthTracker`) and consider organizing into:
  ```text
  healthtracker/
  ├── backend/           # Spring Boot app + Dockerfile
  ├── frontend/          # Vite + React app + Dockerfile + nginx.conf
  ├── docker-compose.yml # Production/local full stack
  ├── .env.example       # Template for required env vars (real .env gitignored)
  └── README.md
  ```

---

## 5. Docker Compose Architecture Proposal

Converting to Docker Compose makes local development one command (`docker compose up --build`) and enables portable self-hosting on any VPS or home server.

### Proposed Services
1. **`db` (`postgres:16-alpine` or `17-alpine`)**
   - Persists data in a named Docker volume (`pgdata`).
   - Configured via `.env` (`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`).
   - Built-in `pg_isready` healthcheck so `backend` waits until Postgres is ready.
2. **`backend` (Multi-stage Spring Boot build)**
   - Stage 1: `maven:3.9-eclipse-temurin-17-alpine` (or Java 21 LTS) builds the JAR.
   - Stage 2: `eclipse-temurin:17-jre-alpine` (or `21-jre-alpine`) runs as a non-root user.
   - Memory-tuned (`JAVA_OPTS="-XX:MaxRAMPercentage=75.0"`) so it runs comfortably even on 512MB–1GB environments.
   - Runs plain HTTP on internal port `8080` (never exposed directly to the internet in prod).
   - Reads DB URL, DB credentials, JWT/session secret, and CORS origin strictly from environment variables.
   - Runs Flyway migrations automatically on startup.
3. **`frontend` (Multi-stage Vite + Nginx build)**
   - Stage 1: `node:22-alpine` runs `npm ci && npm run build`.
   - Stage 2: `nginx:alpine` serves static React assets, handles SPA routing (`try_files $uri /index.html`), and reverse-proxies `/api/*` → `http://backend:8080/api/*`.
   - **Big Benefit:** Because `/api` is served from the same origin as the React app, **CORS issues disappear completely** and `HttpOnly` auth cookies work effortlessly.
4. **`caddy` (Optional production reverse proxy for VPS deployments)**
   - Automatically provisions and renews free Let's Encrypt HTTPS certificates with a 4-line `Caddyfile` if you point a domain name at your VPS.

---

## 6. Low-Cost / No-Cost Deployment Options

Spring Boot (JVM) typically needs **~300MB–512MB RAM** at rest, plus PostgreSQL and static React hosting. Here are the best low/no-cost hosting approaches:

### Option A: Oracle Cloud (OCI) "Always Free" VM + Docker Compose — **$0/month**
- **What you get:** Up to 2 ARM Ampere OCPUs + 12GB RAM permanently free on purely Free Tier accounts (up to 4 OCPUs + 24GB RAM free on Pay-As-You-Go accounts), plus 2 AMD micro VMs and 200GB block storage.
- **How it works:** Run your exact `docker-compose.yml` (`db` + `backend` + `frontend` + `caddy` for automatic HTTPS).
- **Pros:** Truly $0/month, zero cold starts, plenty of RAM for Java + Postgres, full control, easy backups.
- **Cons:** Requires credit card for identity verification; ARM capacity in popular regions can sometimes require retrying or choosing a secondary region; basic Linux VM upkeep (OS updates/firewall).

### Option B: Free-Tier Managed PaaS Split — **$0/month** (with cold starts)
- **Frontend:** **Cloudflare Pages**, **Vercel**, or **Netlify** ($0/mo, global CDN, auto-HTTPS, git push deploys).
- **Database:** **Neon** or **Supabase** free PostgreSQL ($0/mo; Neon has ~1s cold start on scale-to-zero; Supabase pauses after 7 days idle).
- **Backend:** **Render** (Free Web Service) or **Koyeb** (Free tier) running your backend Dockerfile ($0/mo, 512MB RAM).
- **Pros:** Zero server administration, automatic HTTPS, git-push CI/CD.
- **Cons:**
  - Free backend services sleep after ~15 min of inactivity (~30–60s cold start on first request).
  - 512MB RAM is tight for Spring Boot — requires JVM tuning (`-Xmx256m`–`320m`, HikariCP `maximum-pool-size: 3`).
  - Frontend and backend are on different domains, so CORS & cross-site cookies/JWT must be configured carefully.

### Option C: Budget VPS + Docker Compose — **~$4–$6/month**
- **Providers:** **Hetzner Cloud** (~$4.50/mo for 4GB RAM), **DigitalOcean**, **Vultr**, or **Linode/Akamai** (~$6/mo for 1–2GB RAM).
- **How it works:** Same `docker-compose.yml` + Caddy auto-HTTPS as Option A.
- **Pros:** Very reliable, instant signup, no cold starts, generous RAM, simple single-box deployment.
- **Cons:** Small monthly cost (~$5/mo) and minimal Linux server maintenance.

### Option D: Railway (Managed Docker / PaaS) — **~$5/month**
- **How it works:** Deploy Postgres + Spring Boot + React directly from GitHub on Railway's Hobby plan ($5/mo covers usage for a low-traffic personal app).
- **Pros:** Minimal ops, no cold starts, supports multiple services cleanly.
- **Cons:** Costs ~$5/mo once trial credits expire.

### Option E: Self-Hosted at Home (Raspberry Pi / Spare PC) + Cloudflare Tunnel — **$0/month**
- **How it works:** Run `docker compose` on a home machine and expose it securely via `cloudflared` (Cloudflare Tunnel) with automatic HTTPS and optional Cloudflare Access login protection.
- **Pros:** $0/month (aside from existing hardware/power), no port forwarding required, your personal health data stays physically on your own hardware.
- **Cons:** Requires an always-on machine at home; uptime depends on home internet/power.

### Recommendation Summary
- **Want $0/mo + easiest ops (OK with 30–60s wake-up delay)?** → **Option B** (Cloudflare Pages + Render/Koyeb + Neon).
- **Want $0/mo + zero cold starts + Docker Compose?** → **Option A** (Oracle Cloud Always Free) or **Option E** (Home server + Cloudflare Tunnel).
- **Want zero hassle + Docker Compose + no cold starts for ~$5/mo?** → **Option C** (Hetzner/DO VPS) or **Option D** (Railway).

---

## 7. Suggested Roadmap (Once You're Ready to Proceed)

1. **Phase 1 — Repo Cleanup & Backend Fixes**
   - Clean up `.gitignore`, rotate/remove hardcoded secrets & committed certs, reorganize into `backend/` and `frontend/` (archiving Angular).
   - Fix critical Hibernate/Jackson/DAO bugs (`@Modifying`, monthly average queries, DTOs, `BloodType` setter, `Long` IDs, `LocalDate`).
   - Add Flyway migrations + `bloodtypes` seed data + Actuator health endpoint.
2. **Phase 2 — Security & Complete REST API**
   - Replace hardcoded `admin` Basic Auth with real per-user auth (BCrypt + JWT cookie or Spring Session).
   - Enforce per-user ownership on all endpoints, add validation & error handling, add edit/delete endpoints and glucose year filtering.
   - Add automated backend tests.
3. **Phase 3 — New React Frontend**
   - Scaffold clean Vite + React (+ TypeScript) app.
   - Implement full feature parity with Angular (Login, Register, Profile, BP Readings + Chart + Year Filter, Glucose Readings + Chart + Year Filter, Create/Edit/Delete forms) with modern responsive UI.
4. **Phase 4 — Docker Compose & Deployment**
   - Create production multi-stage Dockerfiles, `nginx.conf` API proxy, `docker-compose.yml`, and `.env.example`.
   - Verify end-to-end locally with `docker compose up --build`, then deploy to your chosen hosting option.

---

## 8. Questions for You

Before making any changes, it would help to know your preferences on a few decisions:

1. **Intended Audience & Privacy:** Is this primarily for **personal/family use** (1–5 users) or do you want **public open registration**? *(If personal-only, we could optionally allow disabling open registration or putting it behind an invite code / Cloudflare Access.)*
2. **Existing Data:** Do you currently have real historical blood pressure / glucose readings in a local PostgreSQL database that we need to preserve and migrate, or are we starting with a fresh database?
3. **Angular Codebase:** Are you okay with archiving `angular-frontend/` (e.g., on a git tag/branch) and deleting it from `main`, or would you prefer to keep the folder around while React is being built?
4. **React Preferences:**
   - Do you prefer **TypeScript** (recommended) or plain **JavaScript**?
   - Any UI styling preference? (e.g., **Tailwind CSS**, **Material UI / MUI** similar to the old Angular Material look, or **Bootstrap**?)
5. **Features & Scope:**
   - Do you want to include **edit/delete** for readings and **year filtering for glucose** right away?
   - Do you want to store **date + time of day** (e.g., morning vs. evening readings) instead of date-only?
   - Are `ExerciseEntry` and `FoodEntry` planned for later, or should those unfinished placeholder classes be removed for now?
6. **Deployment Target:** Which deployment option appeals most to you (**Oracle Always Free**, **Free PaaS like Render + Neon + Cloudflare Pages**, **~$5/mo VPS**, or **Home server + Cloudflare Tunnel**), and do you already own a custom domain name?
7. **Uncommitted Git Changes:** Do you want to commit your current working-tree changes as a baseline checkpoint before we start refactoring?
