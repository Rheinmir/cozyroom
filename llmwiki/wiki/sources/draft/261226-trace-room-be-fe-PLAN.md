---
type: draft
title: 261226-trace-room-be-fe-PLAN
status: approved
timestamp: 2026-12-26
task:
---

# Theo dấu — PLAN thi hành

**Goal:** Mỗi lượt dùng cozyroom để lại dấu từ ngón tay tới database; chỗ hỏng hiện ở tab Theo dấu kèm lý do.
**Architecture:** Dịch vụ Go `trace/` đọc nhật ký các phần qua Kubernetes (chỉ đọc) và nhận tin của trình duyệt ở `/api/trace`, làm sạch, ghép theo mã lượt, giữ bằng tệp trên máy nhà. App không gọi và không chờ nó. Mã lượt là `traceparent` theo W3C; lượt phát nhạc dùng luôn `attempt_id`.
**Tech stack:** Go chỉ dùng thư viện chuẩn, `go test`; nginx `log_format` dạng JSON; React 18, TypeScript, Vite; pgx `QueryTracer`; `fe-ui-check.mjs`.
**SPEC nguồn:** `wiki/sources/draft/261226-trace-room-be-fe.md` (đã duyệt 26/12/2026)

## Origin
- **SPEC:** `wiki/sources/draft/261226-trace-room-be-fe.md`
- **Commit:** _(verify-before-commit điền)_

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Dấu vết không đọc và không ghi database này. Không đổi mount của container đang chạy.
- Không phần nào của app được chờ bộ theo dấu. Gửi dấu xong là đi tiếp, không cần trả lời.
- Bộ theo dấu chỉ có quyền đọc nhật ký và trạng thái trong `cozyroom-k8s`, không có quyền sửa hay khởi động lại thứ gì.
- Không ghi: chữ người ta gõ để tìm, nội dung trò chuyện, ghi chú, câu trả lời biểu mẫu, mật khẩu, địa chỉ mạng. Không gửi dấu vết ra dịch vụ ngoài. Không đưa dấu vết thật vào repo, vì repo công khai.
- Chuỗi hiển thị đi qua `t()` (FE-I04). Trang mới phải có trong `rooms.ts` (FE-A14). Không thứ gì cử động mãi (FE-P10). Không sọc màu dọc một cạnh (FE-S06). Nút trên điện thoại cao ít nhất 44 px.
- `gate.sh` phải PASS trước khi đưa lên. Giữ bản cũ ở `:rollback`.

## File structure
- Tạo `trace/mark.go`: hình dạng một dấu, làm sạch, gọi tên đường dẫn, thế nào là hỏng.
- Tạo `trace/read.go`: đọc nhật ký và trạng thái các phần, chỗ đang đọc dở.
- Tạo `trace/keep.go`: tệp theo ngày, tổng theo ngày, gom lỗi, trần dung lượng.
- Tạo `trace/watch.go`: việc hằng ngày, tự thử mỗi 5 phút, trang ngoài cần canh.
- Tạo `trace/web.go`, `trace/guard.go`, `trace/main.go`, `trace/trace_test.go`.
- Tạo `Dockerfile.trace`, `k8s/trace.yaml`. Sửa `nginx.conf`.
- Tạo `frontend/src/trace/send.ts`, `send.check.ts`, `api.ts`, `words.ts`, `TracePage.tsx`, `trace.css`.
- Sửa `frontend/src/main.tsx`, `PlayerContext.tsx`, `routes.ts`, `AppRoutes.tsx`, `shell/rooms.ts`, `pages/HomePage.tsx`, `i18n/*.json`, `scripts/fe-ui-check.mjs`, `scripts/gate.sh`, `RULES.md`.
- Tạo `backend/internal/trace/trace.go`, `trace_test.go`. Sửa `backend/internal/api/routes.go`, `backend/internal/db/db.go`, `backend/internal/cron/cron.go`, `backend/cmd/server/main.go`.
- Sửa `forms/main.go`: lỗi ghi kèm mã lượt.

### Task 1: Bộ theo dấu

**Thoả:** FR-001, FR-002, FR-003, FR-004, FR-007, FR-009, FR-010, FR-011, FR-014, FR-016

**Files:**
- Tạo: `trace/*.go`, `Dockerfile.trace`, `k8s/trace.yaml`
- Test: `trace/trace_test.go`

**Interfaces:**
- Consumes: dòng JSON của nginx (Task 2), dòng `TRACE {json}` của backend (Task 3), Secret `cozyroom-owner`
- Produces: `type Mark {t,id,at,do,on,ms,code,bad,why,dev,kind,bot}`; `at` là `me|door|music|store|out|job`
- Produces, ai cũng gọi được: `POST /api/trace` (tối đa 16 KB, 40 dấu), `GET /api/trace/ping`
- Produces, chủ nhà (header `X-Owner-Password`): `GET /api/trace/now?day=`, `GET /api/trace/run/{id}?day=`, `POST /api/trace/issues/{id}` `{"state":"fixed|skip|open"}`; `GET /api/trace/dot` với header `X-Trace-Key`

**Depends:** —
**Verify:** `docker run --rm -v "$PWD/trace":/src -w /src golang:alpine go test ./...`

- [ ] **Step 1: viết test fail** cho việc làm sạch, ví dụ:

```go
for in, want := range map[string]string{
	"/api/forms/f/kQz81xYb/files": "/api/forms/f/{id}/files",
	"/media/audio/0123456789abcdef": "/stream/{id}",
} {
	if got := road(in); got != want { t.Fatalf("road(%q) = %q, want %q", in, got, want) }
}
```

- [ ] **Step 2: chạy**, mong đợi FAIL `undefined: road`.
- [ ] **Step 3: viết dịch vụ**, chạy lại, mong đợi `ok  cozyroom/trace`.
- [ ] **Step 4: đưa lên cụm**, tắt nó đi rồi mở Nhạc, mong đợi app chạy như thường; bật lại, mong đợi có đủ quãng đã tắt.
- [ ] **Step 5: commit** `feat(trace): service that keeps the marks`.

### Task 2: Cổng vào và trình duyệt

**Thoả:** FR-001, FR-002, FR-005, FR-006, FR-011

**Files:**
- Sửa: `nginx.conf`, `frontend/src/main.tsx`, `frontend/src/PlayerContext.tsx`
- Tạo: `frontend/src/trace/send.ts`, `send.check.ts`

**Interfaces:**
- Consumes: `POST /api/trace`
- Produces: `start(): void`, `mark(do, more): void`, `tapId(): string`; dòng nhật ký `{"trace","t","m","p","s","ms","h","ua","bot"}`

**Depends:** Task 1
**Verify:** `node frontend/src/trace/send.check.ts && bash frontend/scripts/gate.sh`

- [ ] **Step 1: viết `send.check.ts`**: gửi hỏng không làm hỏng `fetch`, lời báo lỗi không mang chữ trong ngoặc kép.
- [ ] **Step 2: chạy**, mong đợi FAIL `Cannot find module`.
- [ ] **Step 3: viết `send.ts` và phần nginx**, chạy lại, mong đợi PASS.

```nginx
# dòng nhật ký của cổng vào: không có địa chỉ mạng, không có chữ sau dấu hỏi
log_format trace escape=json '{"trace":"$trace_id","t":$msec,"m":"$request_method","p":"$trace_road","s":$status,"ms":$request_time,"h":"$upstream_header_time","ua":"$http_user_agent","bot":"$http_x_machine"}';
```

- [ ] **Step 4: commit** `feat(trace): one id from the finger to the server`.

### Task 3: Bên trong máy chủ nhạc

**Thoả:** FR-005, FR-008, FR-009

**Files:**
- Tạo: `backend/internal/trace/trace.go`, `trace_test.go`
- Sửa: `backend/internal/api/routes.go:50-72`, `backend/internal/db/db.go:10-24`, `backend/internal/cron/cron.go`, `backend/cmd/server/main.go`

**Interfaces:**
- Consumes: header `traceparent`
- Produces: `trace.Begin(r) (*trace.Run, *http.Request)`, `(*Run).Step(at, do string, start time.Time, err error)`, `trace.Outside(http.RoundTripper) http.RoundTripper`, `trace.Database` (pgx `QueryTracer` và `ConnectTracer`)

**Depends:** Task 1
**Verify:** `docker run --rm -v "$PWD/backend":/src -w /src golang:alpine go test ./internal/trace ./internal/api`

- [ ] **Step 1: viết test fail**: một handler trả 500 kèm lý do; người dùng chỉ nhận câu gọn, dòng `TRACE` có lý do.

```go
h := Handler(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
	http.Error(w, "dial tcp 10.0.0.1:5432: refused", 500)
}))
w := httptest.NewRecorder()
h.ServeHTTP(w, httptest.NewRequest("GET", "/api/songs", nil))
if strings.Contains(w.Body.String(), "10.0.0.1") { t.Fatal("the visitor sees the machine") }
```

- [ ] **Step 2: viết gói `trace`**, chạy lại, mong đợi PASS.
- [ ] **Step 3: dựng image, chờ lúc không ai nghe**, khởi động lại backend đúng một lần.
- [ ] **Step 4: commit** `feat(trace): the steps inside the music server`.

### Task 4: Việc chạy ngầm và máy móc

**Thoả:** FR-009, FR-010

**Files:**
- Sửa: `trace/watch.go`, `trace/read.go`
- Tạo: `frontend/scripts/job-mark.sh`

**Interfaces:**
- Consumes: `$SERVICE_RESULT` của systemd, trạng thái pod
- Produces: dòng trong `jobs.jsonl`: `{"job","t","end","ok","why"}`

**Depends:** Task 1
**Verify:** `docker run --rm -v "$PWD/trace":/src -w /src golang:alpine go test -run 'Late|Lost' ./...`

- [ ] **Step 1: viết test fail**: quá giờ mà chưa có dấu thì là lỗi; mất lượt tự thử thì không được nói "tốt".
- [ ] **Step 2: viết phần canh**, gắn `ExecStartPre` và `ExecStopPost` cho hai việc hằng ngày, chạy lại, mong đợi PASS.

```ini
ExecStartPre=/bin/bash job-mark.sh trending begin
ExecStopPost=/bin/bash job-mark.sh trending end
```

- [ ] **Step 3: commit** `feat(trace): daily jobs and the parts of the house`.

### Task 5: Tab Theo dấu

**Thoả:** FR-012, FR-013, FR-014, FR-015

**Files:**
- Tạo: `frontend/src/trace/TracePage.tsx`, `trace.css`, `api.ts`, `words.ts`
- Sửa: `routes.ts`, `AppRoutes.tsx`, `shell/rooms.ts`, `pages/HomePage.tsx`, `i18n/vi.json`, `i18n/en.json`

**Interfaces:**
- Consumes: các địa chỉ của Task 1
- Produces: trang `/system/trace`; `/system/debug` dẫn sang

**Depends:** Task 1
**Verify:** `cd frontend && npx tsc --noEmit -p . && node scripts/fe-ui-check.mjs --only FE-A43`

- [ ] **Step 1: viết phép kiểm FE-A43** với dữ liệu giả có một chỗ hỏng, kèm lỗi cố ý; chạy, mong đợi FAIL.

```bash
node scripts/fe-ui-check.mjs --dist dist --only FE-A43               # PASS
node scripts/fe-ui-check.mjs --dist dist --only FE-A43 --self-test   # lỗi cố ý bị bắt
```

- [ ] **Step 2: viết trang**, chạy lại, mong đợi PASS và `--self-test` báo `caught`.
- [ ] **Step 3: nhìn bằng mắt** ở nhiều giao diện, điện thoại và máy tính.
- [ ] **Step 4: commit** `feat(trace): the tab`.

### Task 6: Dọn lỗi

**Thoả:** FR-015, FR-016

**Files:**
- Tạo: `backend/internal/api/detect.go`, `backend/internal/api/quiet_failures_test.go`
- Sửa: `backend/internal/api/lastfm.go`, `backend/internal/api/lyrics.go`, `backend/internal/api/ebook_pages.go`, `backend/internal/api/video.go`, `backend/internal/api/handler.go`

**Interfaces:**
- Consumes: danh sách chỗ hỏng thật từ Task 1
- Produces: mỗi lỗi có nguyên nhân, bản sửa hoặc lý do cho qua, ghi trong `wiki/log.md`

**Depends:** Task 1, Task 2, Task 3, Task 5
**Verify:** `GET /api/trace/now` không còn chỗ hỏng nào do cozyroom gây ra trong bảy ngày

- [ ] **Step 1: với từng lỗi**: tái hiện, tìm gốc, viết phép kiểm trượt trên bản cũ, sửa, chạy lại.

```go
func TestBookFailure(t *testing.T) {
	_, gone := listEpubPages(filepath.Join(t.TempDir(), "gone.epub"))
	w := httptest.NewRecorder()
	bookFailure(w, gone)
	if w.Code != http.StatusNotFound { t.Fatalf("a book whose file is gone: %d", w.Code) }
}
```

- [ ] **Step 2: commit** một bản sửa cho mỗi nhóm lỗi.
