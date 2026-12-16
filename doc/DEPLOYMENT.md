# Deployment & CI/CD

## Architecture

```
Visitor ─▶ Cloudflare (DNS + proxy) ─▶ OVH VPS
                                         │
                                         ▼
                             Caddy  (TLS, routes by subdomain)
                                         │  network: caddy_proxy, alias mobility-web:8080
                                         ▼
                       ┌─────────── web container (nginx) ───────────┐
                       │  /       → static React build (SPA fallback) │
                       │  /api/*  → proxy ──▶ api container :8000     │──▶ db (Postgres, internal network)
                       └──────────────────────────────────────────────┘
```

* Only Caddy publishes ports (80/443). `web`, `api` and `db` publish nothing in production.
* `db` sits on an `internal` network: it cannot reach the internet and is reachable only by `api`.

## Pipeline

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `ci.yml` | every pull request | **web**: lint, format check, typecheck, tests, build, "no mock code in bundle" check · **api**: syntax check + tests (with a Postgres service) · **docker**: builds both images, starts the *production* compose stack and smoke-tests `/healthz`, `/api/health`, `/` and a deep link |
| `deploy.yml` | push to `main` | runs `ci.yml` → builds and pushes `ghcr.io/<owner>/<repo>-api` and `-web` (tags: commit SHA + `latest`) → uploads the compose files to the VPS over SSH → runs `scripts/deploy.sh` → checks `PUBLIC_URL/api/health` |
| `deploy.yml` | manual (*Run workflow*) | with an `image_tag` (an old commit SHA): redeploys that version without rebuilding = **rollback** |

`scripts/deploy.sh` (runs on the VPS): pulls the new images, starts the stack with `--wait` (health-gated),
and **automatically restores the previous version** if the new one does not become healthy. The job then
fails, so you get notified. The tag currently deployed is stored in `.deployed_tag`.

Nothing secret is stored in git or shipped by the pipeline: `.env` (DB password…) lives only on the server.

## One-time setup

### 1. Cloudflare

* DNS: an `A` record `mobility` → your VPS IP, proxied (orange cloud).
* SSL/TLS mode: **Full (strict)**.
* For SSH, GitHub must reach the VPS **directly**: use the raw IP, or a second *DNS-only* (grey cloud)
  record such as `ssh.example.com`. SSH cannot go through the Cloudflare proxy.

### 2. VPS (OVH)

```bash
# Docker Engine + Compose plugin (v2.20+): https://docs.docker.com/engine/install/
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy          # note: docker group ≈ root on this machine
sudo install -d -o deploy -g deploy /opt/epimobility
```

Create a key pair **on your own machine** (dedicated to deployments, no passphrase):

```bash
ssh-keygen -t ed25519 -N "" -C github-actions-deploy -f ./deploy_key
ssh user@ip \
  'sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh \
   && sudo tee -a /home/deploy/.ssh/authorized_keys >/dev/null \
   && sudo chown deploy:deploy /home/deploy/.ssh/authorized_keys \
   && sudo chmod 600 /home/deploy/.ssh/authorized_keys' < ./deploy_key.pub
ssh-keyscan -p 22 <vps-ip>
```

Check the host key fingerprint printed by `ssh-keyscan` against the one on the server
(`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`), then keep password login disabled in `sshd_config`.

Create the production environment file (once, on the VPS):

The pipeline only uploads the compose files and `deploy.sh`, so `.env` is yours to create. Adjust the URL:

```bash
sudo -u deploy tee /opt/epimobility/.env >/dev/null <<EOF
POSTGRES_USER=mobility
POSTGRES_DB=mobility
POSTGRES_PASSWORD=$(openssl rand -base64 32 | tr -d '/+=')
DB_HOST=db
PUBLIC_URL=https://mobility.example.com
EOF
sudo -u deploy chmod 600 /opt/epimobility/.env
```

### 3. Caddy

If you already run Caddy: attach it to a Docker network named `caddy_proxy` and add the block from
[`deploy/Caddyfile.example`](../deploy/Caddyfile.example) for your subdomain. If you do not, 
[`deploy/caddy-compose.example.yml`](../deploy/caddy-compose.example.yml) is a ready-to-use stack that
creates that network. `deploy.sh` stops with a clear message if the network does not exist.

Behind Cloudflare, also enable the `trusted_proxies` block from the example. Otherwise the API sees
Cloudflare's IPs instead of visitors', which makes per-IP rate limiting useless.

### 4. GitHub

*Settings → Environments → New environment* `production` (optionally add *required reviewers* so each
deploy needs a click). Then add:

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `VPS_HOST` | VPS IP or DNS-only hostname |
| Secret | `VPS_USER` | `deploy` |
| Secret | `VPS_SSH_KEY` | full content of `deploy_key` (the **private** key) |
| Secret | `VPS_SSH_KNOWN_HOSTS` | output of `ssh-keyscan` above |
| Secret | `VPS_PORT` | *(optional)* default `22` |
| Variable | `PUBLIC_URL` | `https://mobility.example.com` (enables the post-deploy check) |
| Variable | `DEPLOY_PATH` | *(optional)* default `/opt/epimobility` |

Push to `main`: the first deploy happens by itself. Delete `deploy_key` from your machine afterwards.

**Image access.** The first push creates the packages on GHCR, linked to the repository through the
`org.opencontainers.image.source` label. The pipeline hands the server a short-lived workflow token for
the pull, so no long-lived registry credential is stored on the VPS. If the pull is denied, check the
package's *Package settings → Manage Actions access*, or make the two packages public.

## Day-to-day

```bash
cd /opt/epimobility
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f --tail=100 api web
cat .deployed_tag                                   # version currently running
IMAGE_TAG=<older-sha> ./scripts/deploy.sh           # manual rollback from the server
```

**Backups are not set up.** Data lives in the `db-data` volume. A minimal nightly dump (cron, as `deploy`):

```bash
cd /opt/epimobility && docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > ~/backups/mobility-$(date +%F).sql.gz
```

## Why push-over-SSH, and what else you could do

The pipeline *pushes* to the server because it gives immediate feedback in GitHub (green/red, logs,
rollback button) and needs no extra software on the VPS. Alternatives if your needs change:

* **Pull-based (Watchtower, or a cron job running `deploy.sh`)**: the VPS polls GHCR and updates itself, so
  no inbound SSH is needed. Simpler firewall, but no health-gated rollback or deploy status in GitHub.
* **Webhook** (e.g. `adnanh/webhook` on the VPS behind Caddy): CI calls an HTTPS endpoint that runs
  `deploy.sh`. Avoids SSH, but you must secure that endpoint yourself.
* **Ansible** (the repo already has an empty `ansible/` folder): worth it once you manage several servers
  or want the VPS itself (Docker install, users, firewall, Caddy) described as code. It would replace the
  one-time manual setup above, and could be run from the same workflow.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `Could not resolve hostname` / timeout in the SSH step | `VPS_HOST` is a proxied (orange-cloud) Cloudflare name, or the provider firewall blocks SSH |
| `Host key verification failed` | `VPS_SSH_KNOWN_HOSTS` is missing, wrong, or for another port |
| `.env not found` | create `/opt/epimobility/.env` (step 2) |
| `network caddy_proxy does not exist` | start the Caddy stack first (step 3) |
| `denied` while pulling | see *Image access* above |
| deploy job red, site still up | the new version was unhealthy; it was rolled back. Read the container logs printed in the job |
| 502 from Caddy | `web` is not on `caddy_proxy`: make sure you used **both** compose files |
