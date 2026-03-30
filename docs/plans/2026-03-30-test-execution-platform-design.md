# Test Execution Platform Design

**Date:** 2026-03-30
**Problem:** Current Docker-per-job model will run out of memory at scale (hundreds of thousands of concurrent test submissions)
**Solution:** Job queue + fixed worker pool on cost-effective VPS infrastructure

---

## Architecture Overview

```
User CLI (shipr run --suite {suite})
           ↓
   API Endpoint (provider backend)
           ↓
   Job Queue (Redis)
           ↓
   Worker Pool (4-8 concurrent workers on same VPS)
           ↓
   Docker Container (runs Playwright, isolated per job)
           ↓
   Results uploaded to Dashboard
```

### Key Components

- **API Server:** Receives test job submissions from CLI, validates, enqueues them
- **Redis Queue:** FIFO job queue (BullMQ or similar for Node.js)
- **Worker Pool:** Fixed number of processes that pull jobs from queue, spawn Docker container, wait for completion, push results
- **Docker Container:** Stateless, ephemeral — created per job, destroyed after
- **Storage:** S3 or similar for test reports/logs (embed in results initially)

### Resource Efficiency

- At any moment, only N containers run (N = pool size, e.g., 4-8)
- Idle containers cost nothing
- Queue grows when tests submit faster than workers can process (acceptable)
- Predictable memory/CPU footprint

---

## Job Lifecycle & Data Model

### Job Flow

1. **CLI submits job to API:**
   ```json
   {
     "jobId": "uuid",
     "userId": "user123",
     "suite": "e2e-auth",
     "config": { /* test config */ },
     "repositoryUrl": "https://github.com/...",
     "branch": "main",
     "timestamp": "2026-03-30T12:00:00Z"
   }
   ```

2. **API validates, enqueues, returns job ID immediately to CLI**
   - CLI gets `jobId` and can poll for status
   - Option for webhooks to notify CLI when done

3. **Worker picks up job from Redis queue**
   - Clones repo (or downloads artifacts)
   - Spins up Docker container with test code mounted
   - Sets 30-60 min timeout per job
   - Captures stdout/stderr + exit code

4. **After container finishes**
   - Results stored in Redis (temporary) or S3 (permanent)
   - Status marked as `completed` / `failed`
   - CLI polls and fetches results

### Job States

`pending` → `running` → `completed|failed`

---

## Infrastructure Setup

### Provider: DigitalOcean

**Cost:** $4-6/month for starter Droplet

**Why DigitalOcean:**
- Low cost, simple pricing ($4-6/month for small Droplet)
- Standard Linux environment, Docker pre-available
- Easy horizontal scaling (add more Droplets later)
- No vendor lock-in

**Setup:**
1. Create a $6/month DigitalOcean Droplet (Ubuntu 24.04, Docker enabled)
2. SSH in, install Node.js + Redis
3. Deploy API server + worker pool code
4. Configure Docker daemon for workers
5. Point CLI at API endpoint

### VPS Configuration

```
DigitalOcean Droplet (Ubuntu 24.04)
├── Node.js (API server + worker pool)
├── Redis (job queue)
├── Docker daemon (for spawning test containers)
└── pm2 (process manager)
```

---

## Deployment Strategy

### Step 1: Bootstrap VPS

```bash
ssh ubuntu@<VPS_IP>

# Update system
sudo apt-get update && sudo apt-get upgrade -y

# Install dependencies
sudo apt-get install -y nodejs npm docker.io redis-server

# Add user to docker group
sudo usermod -aG docker ubuntu

# Create app directory
mkdir -p /app/shipr
```

### Step 2: Deploy Application Code

```bash
cd /app/shipr
git clone <your-repo> .
npm install
```

**Application structure (minimal):**
```
src/
├── api.ts           # Express server, /submit endpoint
├── worker.ts        # Worker pool, pulls from Redis
├── docker-utils.ts  # Docker spawning/cleanup logic
└── types.ts         # Job types
```

### Step 3: Keep Processes Running with pm2

```bash
# Install pm2 globally
sudo npm install -g pm2

# Start API server
pm2 start "npm run api" --name shipr-api

# Start worker pool
pm2 start "npm run workers" --name shipr-workers

# Save and enable startup
pm2 save
pm2 startup
```

### Step 4: Connect CLI to API

- CLI configuration points to `https://<VPS_IP>:3000`
- Initially use self-signed HTTPS cert
- Upgrade to Let's Encrypt + domain later

### Step 5: Monitoring

```bash
# Check logs
pm2 logs

# Monitor processes
pm2 monit

# List running processes
pm2 list
```

---

## CI/CD: Auto-Deploy on Push to Main

### GitHub Actions Workflow (`.github/workflows/deploy.yml`)

```yaml
name: Deploy to VPS

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Deploy via SSH
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.VPS_HOST }}
          username: ubuntu
          key: ${{ secrets.VPS_SSH_KEY }}
          script: |
            cd /app/shipr
            git pull origin main
            npm install
            pm2 restart shipr-api shipr-workers
```

### GitHub Secrets Setup

1. Generate SSH key on VPS:
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/deploy_key -N ""
   cat ~/.ssh/deploy_key  # Copy private key
   ```

2. Add to GitHub repo → Settings → Secrets:
   - `VPS_HOST`: Your VPS IP address
   - `VPS_SSH_KEY`: Private key content from above

**Result:** Every push to main auto-deploys within 1-2 minutes

---

## Implementation Roadmap

### Phase 1: Core Infrastructure (Week 1)
- [ ] Set up DigitalOcean Droplet
- [ ] Bootstrap VPS (Node.js, Docker, Redis)
- [ ] Create Express API server with `/submit` endpoint
- [ ] Set up BullMQ job queue

### Phase 2: Worker Pool (Week 2)
- [ ] Implement worker pool (4 concurrent workers)
- [ ] Add Docker container spawning logic
- [ ] Implement Playwright test execution inside container
- [ ] Add result capture and storage

### Phase 3: CLI Integration (Week 2-3)
- [ ] Update CLI to submit jobs to API
- [ ] Add job polling / status checking
- [ ] Add result retrieval from API

### Phase 4: CI/CD & Polish (Week 3)
- [ ] Set up GitHub Actions auto-deploy
- [ ] Add logging/monitoring (pm2 logs initially)
- [ ] Test end-to-end: CLI → API → Worker → Docker → Results

### Phase 5: Future Optimizations (After MVP)
- [ ] Managed Redis (DigitalOcean or AWS)
- [ ] S3 for persistent test reports
- [ ] Horizontal scaling (add more Droplets)
- [ ] Kubernetes migration (if needed at scale)
- [ ] Dashboard integration for results

---

## Cost Breakdown (Monthly)

| Component | Cost | Notes |
|-----------|------|-------|
| DigitalOcean Droplet ($6/mo) | $6 | Covers API, workers, Redis, Docker |
| Domain (optional) | $0-12 | Use free DNS initially |
| S3 storage (optional) | $0-2 | Only if storing large test reports |
| **Total** | **$6** | Scales to ~$12-20 as you grow |

---

## Success Criteria

- ✅ CLI can submit a test job and retrieve results
- ✅ Only N containers run concurrently (no memory explosion)
- ✅ Jobs queue up and process in FIFO order
- ✅ Auto-deployment works on push to main
- ✅ Cost remains under $20/month for reasonable load (100s of concurrent jobs)

---

## Open Questions for Implementation

1. **Test timeout:** How long should a single test job timeout? (Suggest: 30-60 min)
2. **Result storage:** Embed in API response initially, or use S3 from day 1?
3. **Logging:** pm2 logs sufficient, or add structured logging (Pino/Winston)?
4. **Webhooks vs polling:** Should CLI poll for results, or use callback webhooks?
5. **Worker count:** Start with 4 workers, measure CPU/memory, adjust per load

---

## Tech Stack Summary

- **Queue:** Redis + BullMQ (Node.js)
- **API:** Express.js
- **Workers:** Node.js child processes
- **Container runtime:** Docker
- **Process manager:** pm2
- **CI/CD:** GitHub Actions
- **Infrastructure:** DigitalOcean VPS

