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
