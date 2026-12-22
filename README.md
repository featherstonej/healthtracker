# HealthTracker

A full-stack personal health tracking application for logging and visualizing **Blood Pressure** (systolic, diastolic, heart rate) and **Blood Sugar / Glucose** readings over time.

## Tech Stack

- **Backend:** Java 21, Spring Boot 3, Spring Security (BCrypt + `HttpOnly` JWT cookies), Spring Data JPA, Flyway migrations, PostgreSQL 16
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Recharts, React Router
- **Infrastructure:** Docker Compose (Nginx SPA + `/api` reverse proxy, plus optional Caddy automatic Let's Encrypt HTTPS for production)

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
├── .env.example             # Environment variable template
└── CODEBASE_AUDIT.md        # Original codebase audit report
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
   *(Your PostgreSQL data persists in the `pgdata` Docker volume unless you run `docker compose down -v`.)*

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
   # Backend tests (uses in-memory H2 in PostgreSQL compatibility mode — no external DB needed)
   cd backend && ./mvnw clean test

   # Frontend lint & production build
   cd frontend && npm run lint && npm run build
   ```

---

## Deploying to Oracle Cloud (OCI Always Free) with DigitalOcean DNS

### 1. Create an Oracle Cloud Ubuntu VM
1. Sign in to [cloud.oracle.com](https://cloud.oracle.com/) and create a **Compute Instance**:
   - **Image:** Ubuntu 24.04 Minimal (or Standard)
   - **Shape:** `VM.Standard.A1.Flex` (*Always Free-eligible* ARM — e.g. 2 OCPUs, 12 GB RAM)
   - **SSH Keys:** Download the private key (`.key`) or paste your public key
2. Note the VM's **Public IPv4 Address**.
3. Open HTTP/HTTPS in OCI's cloud firewall:
   - Open your instance's **Subnet** → **Default Security List** → **Add Ingress Rules**:
     - Source CIDR `0.0.0.0/0`, Protocol `TCP`, Destination Port `80`
     - Source CIDR `0.0.0.0/0`, Protocol `TCP`, Destination Port `443`
     - Source CIDR `0.0.0.0/0`, Protocol `UDP`, Destination Port `443` *(optional, for HTTP/3)*

### 2. Point Your DigitalOcean Subdomain to the VM
1. In **DigitalOcean → Networking → Domains → your domain**, add an **A Record**:
   - **Hostname:** e.g. `health` (creates `health.yourdomain.com`)
   - **Will Direct To:** `<your-OCI-public-IPv4>`
   - **TTL:** `300` (5 minutes)
2. Verify DNS propagation before launching Caddy:
   ```bash
   dig health.yourdomain.com +short
   ```

### 3. Prepare the Ubuntu VM
SSH into the VM:
```bash
chmod 600 your-oci-key.key
ssh -i your-oci-key.key ubuntu@<your-OCI-public-IPv4>
```

Install Docker & Docker Compose plugin:
```bash
sudo apt-get update && sudo apt-get upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# Log out and back in so docker group takes effect
```

Open ports 80 & 443 in Ubuntu's local `iptables` (OCI Ubuntu images block them by default):
```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p udp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

### 4. Deploy with Docker Compose + Caddy Auto-HTTPS
```bash
git clone <your-repo-url> healthtracker
cd healthtracker
cp .env.example .env
```

Edit `.env` with production values:
```env
POSTGRES_DB=healthtracker
POSTGRES_USER=healthtracker
POSTGRES_PASSWORD=<strong-random-password>
JWT_SECRET=<output-of-openssl-rand-base64-48>
APP_COOKIE_SECURE=true
DOMAIN=health.yourdomain.com
```

Start the production stack:
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Check logs to verify Caddy obtained your Let's Encrypt certificate:
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f caddy
```

Visit `https://health.yourdomain.com`!

### 5. Recommended Automated PostgreSQL Backups
Add a nightly backup cron job (`crontab -e`) on the VM:
```bash
mkdir -p ~/backups
# Run daily at 2:00 AM, keeping the last 14 days of compressed SQL dumps:
0 2 * * * cd ~/healthtracker && docker compose exec -T db pg_dump -U healthtracker healthtracker | gzip > ~/backups/healthtracker-$(date +\%F).sql.gz && find ~/backups -name "*.sql.gz" -mtime +14 -delete
```
