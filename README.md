# vault-demo

Demo apps for HashiCorp Vault on Kubernetes.

| Folder | App | Gets from Vault |
|---|---|---|
| `backend/` | Nginx, HTTPS with mTLS | TLS certificate (via VSO) and a KV secret (via Vault Agent Injector) |
| `frontend/` | Node.js dashboard | Server and client TLS certificates (via VSO) |

No secrets are stored in this repo. Everything sensitive is delivered by Vault at runtime.

## Images

`.github/workflows/build-images.yml` builds both folders on every push to `main` and publishes:

```
ghcr.io/<owner>/vault-demo-backend:latest    (+ :sha-<commit>)
ghcr.io/<owner>/vault-demo-frontend:latest   (+ :sha-<commit>)
```
