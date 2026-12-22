# HealthTracker

A full-stack personal health tracking application for logging and visualizing **Blood Pressure** (systolic, diastolic, heart rate) and **Blood Sugar / Glucose** readings over time, with light/dark theme support and CSV import & export.

## Tech Stack

- **Backend:** Java 21, Spring Boot 3, Spring Security (BCrypt + `HttpOnly` JWT cookies), Spring Data JPA, Flyway migrations, PostgreSQL 16
- **Frontend:** React, TypeScript, Vite, Tailwind CSS v4, Recharts, React Router
- **Infrastructure:** Docker Compose (Nginx SPA + `/api` reverse proxy, plus Caddy automatic Let's Encrypt HTTPS for production)

> **Legacy Archive:** The original Angular frontend and pre-upgrade codebase are preserved on git tag `archive/angular-v1` (`git checkout archive/angular-v1`).

---

## Project Structure

```text
healthtracker/
├── backend/                 # Spring Boot 3 REST API + Flyway SQL migrations + Dockerfile
├── frontend/                # Vite + React + TypeScript + Tailwind CSS + Nginx Dockerfile
├── docker-compose.yml       # Local / base stack (PostgreSQL + Backend + Frontend)
├── docker-compose.prod.yml  # Production overlay (adds Caddy with automatic HTTPS)
├── Caddyfile                # Caddy reverse proxy & Let's Encrypt config
└── .env.example             # Environment variable template
```

---

## Quick Start (Local Docker Compose)

1. **Create your `.env` file:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set a strong `POSTGRES_PASSWORD` and `JWT_SECRET` (e.g. `openssl rand -base64 48`).

2. **Build and start the stack:**
   ```bash
   docker compose up --build -d
   ```

3. **Open the app:**
   Navigate to [http://localhost:8080](http://localhost:8080) (or whatever `APP_PORT` you set in `.env`), register an account, and start logging readings.

4. **Stop the stack:**
   ```bash
   docker compose down
   ```
   *(Your PostgreSQL data persists in the `pgdata` Docker volume unless you pass `-v`.)*

---

## Local Development (Without Docker for App Code)

1. **Start PostgreSQL only:**
   ```bash
   docker compose up -d db
   ```
2. **Run the Spring Boot backend (port `8080`):**
   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```
3. **Run the Vite React frontend (port `5173`, proxies `/api` to `localhost:8080`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. **Run tests & checks:**
   ```bash
   # Backend integration tests (in-memory H2 in PostgreSQL compatibility mode — no external DB needed)
   cd backend && ./mvnw clean test

   # Frontend lint & production build
   cd frontend && npm run lint && npm run build
   ```

---

## Deploying on a DigitalOcean Droplet

### 1. Create a Droplet & Point DNS
1. Create an **Ubuntu 24.04** Droplet (1 GB RAM with 2 GB swap, or 2 GB RAM recommended for building images comfortably) using an **SSH key**.
2. In **DigitalOcean → Networking → Domains → your domain**, add an **A Record**:
   - **Hostname:** e.g. `health-tracker`
   - **Will Direct To:** `<your-Droplet-IPv4>`
   - **TTL:** `300`

### 2. Configure DigitalOcean Cloud Firewall (Recommended)
In **DigitalOcean → Networking → Firewalls → Create Firewall**, attach it to your Droplet with:
- **Inbound Rules:**
  - `SSH` — TCP `22` (restrict to your IP if static, or All IPv4/IPv6 with SSH keys only)
  - `HTTP` — TCP `80` — All IPv4, All IPv6 *(required for Let's Encrypt & HTTP→HTTPS redirect)*
  - `HTTPS` — TCP `443` — All IPv4, All IPv6
  - `Custom` — UDP `443` — All IPv4, All IPv6 *(optional, enables HTTP/3 with Caddy)*
- **Outbound Rules:** Allow all TCP, UDP, and ICMP.

*(DigitalOcean Cloud Firewall filters traffic at the network edge before it reaches Docker, avoiding Docker's default `iptables` bypass of `ufw`.)*

### 3. Prepare the Droplet
SSH into the Droplet, create a non-root `deploy` user, install Docker, and enable Docker at boot:
```bash
adduser deploy
usermod -aG sudo deploy
rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy

curl -fsSL https://get.docker.com | sh
usermod -aG docker deploy
sudo systemctl enable --now docker

mkdir -p /opt/healthtracker && chown deploy:deploy /opt/healthtracker
```

### 4. Clone, Configure `.env`, and Launch
```bash
su - deploy
git clone <your-repo-url> /opt/healthtracker
cd /opt/healthtracker
cp .env.example .env
```

Edit `.env` with production values:
```env
POSTGRES_DB=healthtracker
POSTGRES_USER=healthtracker
POSTGRES_PASSWORD=<strong-random-password>
JWT_SECRET=<output-of-openssl-rand-base64-48>
APP_COOKIE_SECURE=true
DOMAIN=health-tracker.yourdomain.com
```

Start the production stack (every service uses `restart: unless-stopped` so it auto-restarts on crashes or Droplet reboots):
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Verify containers and Caddy's automatic Let's Encrypt certificate:
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f caddy
```

### 5. Deploying Future Updates
Pull new commits and rebuild without touching the persistent `pgdata` volume:
```bash
cd /opt/healthtracker
git pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```
> **Never run `docker compose down -v` in production** — the `-v` flag deletes the `pgdata` database volume.

### 6. Configuring Password Reset Emails (Optional SMTP)
Password reset links are generated automatically using `https://${DOMAIN}` in production. To deliver reset links by email, add SMTP settings (port `587` or `465` — DigitalOcean blocks port `25`) to your `.env` file and restart the backend:
```env
MAIL_HOST=smtp.example.com
MAIL_PORT=587
MAIL_USERNAME=your-smtp-username
MAIL_PASSWORD=your-smtp-password
MAIL_FROM=noreply@yourdomain.com
```
If `MAIL_HOST` is left blank, reset links are safely written to the backend container logs (`docker compose logs backend`) instead of sending email.

### 7. Automated Nightly PostgreSQL Backups
Add a daily cron job (`crontab -e`) as your `deploy` user (keeping 14 days of compressed dumps):
```bash
mkdir -p ~/backups
0 2 * * * cd /opt/healthtracker && docker compose exec -T db pg_dump -U healthtracker healthtracker | gzip > ~/backups/healthtracker-$(date +\%F).sql.gz && find ~/backups -name "*.sql.gz" -mtime +14 -delete
```
