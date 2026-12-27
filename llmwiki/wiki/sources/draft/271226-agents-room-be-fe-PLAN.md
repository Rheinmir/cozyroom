---
type: draft
title: 271226-agents-room-be-fe-PLAN
status: approved
timestamp: 2026-12-27
---

# Phòng Agents: PLAN thi hành

**Goal:** Trang Agents của cozyroom mở và điều khiển phiên AGs; mỗi khối trong Sơ đồ khám được và vào được bằng shell.
**Architecture:** Một dịch vụ Go nhỏ `agents/` đứng sau nginx ở `/api/agents`, là cửa duy nhất sang hub AGs. Nó nhận mật khẩu, đổi lấy đăng nhập của hub, niêm phong đăng nhập đó vào cookie của trình duyệt bằng một khoá chỉ có trong bộ nhớ, và chỉ cho qua các việc có tên. Phần khám nằm trong dịch vụ `trace/` vì nơi đó đã có quyền đọc.
**Tech stack:** Go (golang:alpine), React 18 + TypeScript, nginx, k3s. Dòng lệnh vẽ bằng xterm.js (MIT), lấy từ bản đang chạy trong AGs.
**SPEC nguồn:** `wiki/sources/draft/271226-agents-room-be-fe.md` (duyệt 27/12/2026)

## Origin
- **SPEC:** `wiki/sources/draft/271226-agents-room-be-fe.md`
- **Commit:** _(verify-before-commit điền)_

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Không khởi động lại máy chủ nhạc. Không đổi mount của container đang chạy.
- Trang cozyroom mở ra internet. Không ai mở được shell hay ra lệnh cho agent nếu chưa đăng nhập AGs.
- cozyroom không cất mật khẩu hay khoá của AGs ở bất cứ đâu. Địa chỉ trong nhà và tên máy không vào repo, vì repo công khai.
- Phần khám chỉ đọc. Nó chạy các lượt khám viết sẵn, không nhận chữ gõ vào.
- Bộ theo dấu không ghi nội dung trò chuyện với agent hay dòng lệnh.
- Chuỗi hiển thị đi qua `t()` (FE-I04). Không thứ gì cử động mãi (FE-P10). Không sọc màu dọc một cạnh (FE-S06). Nút trên điện thoại cao ít nhất 44 px.
- `gate.sh` phải PASS trước khi đưa lên. Giữ bản cũ ở `:rollback`.

## File structure
- Tạo `agents/main.go`: khởi động, biến môi trường.
- Tạo `agents/door.go`: danh sách đường được phép, chuyển tiếp HTTP và WebSocket.
- Tạo `agents/pass.go`: niêm phong cookie, hết hạn 12 giờ, chặn sai mật khẩu.
- Tạo `agents/block.go`: khối nào mở shell bằng lệnh gì, tự đóng sau 30 phút.
- Tạo `agents/agents_test.go`, `agents/go.mod`, `Dockerfile.agents`, `k8s/agents.yaml`.
- Sửa `nginx.conf`: `location /api/agents`, không ghi nhật ký.
- Tạo `trace/health.go` và `trace/health_test.go`; sửa `trace/web.go`, `trace/read.go`, `k8s/trace.yaml` (đọc bộ nhớ đang dùng).
- Tạo `frontend/src/agents/api.ts`, `useAgents.ts`, `Sessions.tsx`, `Talk.tsx`, `Term.tsx`, `NewSession.tsx`, `AgentsPage.tsx`, `agents.css`, `frontend/public/vendor/xterm/`.
- Sửa `frontend/src/pages/AIAssistantPage.tsx`: nhận cột bên từ trang Agents.
- Tạo `frontend/src/diagrams/Health.tsx`; sửa `DiagramsPage.tsx`, `model.ts`.
- Sửa tệp chữ vi và en, `RULES.md`, `scripts/fe-ui-check.mjs`, `scripts/fe-static.mjs`.

### Task 1: Cửa sang AGs
**Thoả:** FR-001, FR-002, FR-003
**Files:** Tạo `agents/*`, `Dockerfile.agents`, `k8s/agents.yaml`; Sửa `nginx.conf`
**Interfaces:**
- Consumes: hub AGs `/api/login`, `/api/logout`, `/api/machines`, `/api/sessions/all`, `/api/m/<máy>/…`, `/ws/events`, `/ws/term`.
- Produces: `GET /api/agents/me` trả `{in, until, up}`; `POST login {password}`, `POST logout`; `GET machines`, `GET sessions`, `GET m/<máy>/projects`; `POST m/<máy>/sessions {agent,cwd,trusted}`; `POST m/<máy>/sessions/<phiên>/kill|input`; `POST m/<máy>/call/<tên>`; `POST block/<khối>` trả `{machine, session}`; WebSocket `events`, `term?m=&s=`.
**Depends:** —
**Verify:** `bash /tmp/dn/go.sh agents 'go vet ./... && go test ./...'` ra rc 0
- [ ] Viết `agents_test.go`: đường lạ 404, chưa đăng nhập 401, sai 5 lần bị 429 trong 10 phút, quá 12 giờ 401, trang lạ gọi 403. Chạy, thấy fail.
- [ ] Viết `pass.go`, `door.go`, `main.go` tới khi pass.
- [ ] Thử với hub AGs riêng, rồi đưa dịch vụ lên và thêm `location` vào `nginx.conf`.

### Task 2: Trang Agents
**Thoả:** FR-004, FR-005, FR-006, FR-007, FR-008, FR-014
**Files:** Tạo `frontend/src/agents/*`; Sửa `frontend/src/pages/AIAssistantPage.tsx`, `frontend/src/AppRoutes.tsx`, `frontend/src/shell/rooms.ts`
**Interfaces:**
- Consumes: mọi đường của Task 1.
- Produces: địa chỉ `/ai?m=<máy>&s=<phiên>[&xem=lenh]` mở thẳng một phiên.
**Depends:** Task 1
**Verify:** `node scripts/fe-ui-check.mjs --dist <bản dựng> --only "FE-A48"` ra PASS, và `--self-test` bắt được lỗi cố ý
- [ ] Viết luật FE-A48 và kiểm tra của nó trước, chạy thấy đỏ.
- [ ] Viết trang, chạy lại tới khi xanh, nhìn bằng mắt ở máy tính và điện thoại trên nhiều giao diện.

### Task 3: Khám một khối
**Thoả:** FR-009, FR-010, FR-013
**Files:** Tạo `trace/health.go`, `trace/health_test.go`, `frontend/src/diagrams/Health.tsx`; Sửa `trace/web.go`, `k8s/trace.yaml`, `frontend/src/diagrams/DiagramsPage.tsx`
**Interfaces:**
- Produces: `GET /api/trace/health/<khối>` (mật khẩu chủ nhà) trả `{ok, why, want, ready, since, restarts, mem, max, bad, lines[]}`.
**Depends:** —
**Verify:** `bash /tmp/dn/go.sh trace 'go vet ./... && go test ./...'` ra rc 0
- [ ] Test trước: khối đủ bản thì khoẻ, thiếu bản thì hỏng kèm lý do, dòng nhật ký đã bỏ phần riêng tư, khối lạ 404, thiếu mật khẩu 401.
- [ ] Viết `health.go`, rồi phần hiện trong Sơ đồ.

### Task 4: Vào một khối
**Thoả:** FR-011, FR-012
**Files:** Tạo `agents/block.go`; Sửa `frontend/src/diagrams/Health.tsx`
**Interfaces:**
- Consumes: `POST /api/agents/block/<khối>` của Task 1, địa chỉ `/ai?m=&s=&xem=lenh` của Task 2.
**Depends:** Task 1, Task 2, Task 3
**Verify:** `node scripts/fe-ui-check.mjs --dist <bản dựng> --only "FE-A49"` ra PASS
- [ ] Test: mọi khối có gì chạy đều có lệnh; khối lạ 404; lệnh có đồng hồ 30 phút.
- [ ] Thử thật: mở shell từ khối Máy chủ nhạc, gõ một lệnh chỉ đọc, đóng lại.

## Self-review
- Phủ SPEC: FR-001 tới FR-014 đều có task nhận.
- Tên gọi: `/api/agents` là cửa, `block` là khối, `health` là khám, dùng thống nhất ở cả bốn task.
