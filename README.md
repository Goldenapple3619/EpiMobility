# EpiMobility

Epitech project mobility platform


## Caddy setup

### Example Caddyfile

```
http://localhost {
    reverse_proxy web:8080 {
        header_up X-Real-IP {client_ip}
    }
}
```

## CI/CD and deployment

Pull requests are tested by GitHub Actions (lint, typecheck, tests, build, Docker smoke test); every
push to `main` is built, pushed to GHCR and deployed to the VPS automatically, with health-checked
rollback. Setup guide, secrets and rollback instructions: [doc/DEPLOYMENT.md](doc/DEPLOYMENT.md).

## Using the project

### For developpement

#### Running

```
sh ./scripts/start-dev.sh
```

#### Checking logs

```
docker compose logs [service]
```

#### Stopping

```
docker compose down --remove-orphans
```

#### Remove volumes

```
docker compose down --remove-orphans -v
```


### In production

#### Running

```
sh ./scripts/start-prod.sh
```

#### Checking logs

```
docker compose logs [service]
```

#### Stopping

```
docker compose down --remove-orphans
```
