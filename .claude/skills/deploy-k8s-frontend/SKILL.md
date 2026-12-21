# Skill: deploy-k8s-frontend

Deploy frontend image lên K3S cluster. Build Docker image từ WSL2 (Ubuntu-22.04), push lên private registry, rollout restart K8S deployment.

## Trigger

Dùng khi user nói: "deploy", "lên k8s", "push lên cluster", "build và deploy frontend", "rollout frontend", "/deploy-k8s-frontend"

## Environment

| Resource | Value |
|----------|-------|
| WSL2 distro | `Ubuntu-22.04` (K3S master, same physical machine) |
| Private registry | `100.88.197.64:5000` |
| Namespace | `cozyroom-k8s` |
| Deployment | `frontend` |
| Dockerfile | `Dockerfile.frontend` |
| Image tag | `100.88.197.64:5000/cozyroom-frontend:k8s` |

> **Note:** WSL2 truy cập Windows filesystem qua `/mnt/c/`. Project ở `C:\Users\olive\orca\cozyroom` → trong WSL2 là `/mnt/c/Users/olive/orca/cozyroom`.

## Steps

### 0. Gate — bắt buộc, FAIL thì dừng

```bash
cd <worktree sẽ deploy> && bash frontend/scripts/gate.sh 100.88.197.64:5000/cozyroom-frontend:k8s
```

Expected: `GATE: PASS`. Lệnh này đã build luôn image với tag trên, nên bỏ qua bước 1. Chi tiết: `frontend/RULES.md` FE-R06.

### 1. Build image

```bash
wsl -d Ubuntu-22.04 -- bash -c "cd /mnt/c/Users/olive/orca/cozyroom && docker build -t 100.88.197.64:5000/cozyroom-frontend:k8s -f Dockerfile.frontend . 2>&1 | tail -10"
```

Expected: last line `Successfully tagged 100.88.197.64:5000/cozyroom-frontend:k8s`

### 2. Push to registry

Giữ bản đang chạy làm bản quay lại, trước khi ghi đè tag `:k8s`:

```bash
R=100.88.197.64:5000/cozyroom-frontend
D=$(kubectl get pods -n cozyroom-k8s -l app=frontend -o jsonpath='{.items[0].status.containerStatuses[0].imageID}')
docker pull "$D" && docker tag "$D" $R:rollback && docker push $R:rollback
```

```bash
wsl -d Ubuntu-22.04 -- bash -c "docker push 100.88.197.64:5000/cozyroom-frontend:k8s 2>&1 | tail -5"
```

Expected: `k8s: digest: sha256:...`

### 3. Rollout restart

```bash
wsl -d Ubuntu-22.04 -- bash -c "kubectl rollout restart deployment/frontend -n cozyroom-k8s"
```

Expected: `deployment.apps/frontend restarted`

### 4. Verify pods

```bash
wsl -d Ubuntu-22.04 -- bash -c "kubectl rollout status deployment/frontend -n cozyroom-k8s --timeout=90s"
```

Expected: `deployment "frontend" successfully rolled out`

### 5. Kiểm từng pod — bắt buộc

```bash
bash frontend/scripts/check-pods.sh
```

Expected: mọi dòng `ok`. Có dòng `FAIL` thì báo user và quay lại bản cũ:

```bash
kubectl set image deployment/frontend frontend=100.88.197.64:5000/cozyroom-frontend:rollback -n cozyroom-k8s
```

`kubectl rollout undo` không có tác dụng ở đây: bản cũ và bản mới dùng chung tag `:k8s`.

## ⚠️ Notes

- `Dockerfile.frontend` dùng `vite build` output `../backend/dist` (không phải `./dist`) — đây là intentional, không sửa path trong Dockerfile
- Registry container phải đang chạy: `docker ps --filter name=k3s-registry` → `Up`
- Nếu build fail do node_modules: `docker build --no-cache ...`
- Nếu kubectl không nhận lệnh: kiểm tra `export KUBECONFIG=/etc/rancher/k3s/k3s.yaml` trong WSL2

## Related

- Backend deploy: build `Dockerfile` (Go binary), push `cozyroom-backend:k8s`, restart `deployment/backend`
- Full cluster deploy: build cả backend + frontend + cloak-proxy

## Origin

- Distilled: 2026-06-11
- Cleaned: 2026-06-22 (bugs moved to wiki)
