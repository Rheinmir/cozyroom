---
type: draft
title: 241226-form-builder-be-fe-PLAN
status: implemented
timestamp: 2026-12-24
task: T-241226-01
---

# Biểu mẫu — PLAN thi hành

**Goal:** Chủ nhà soạn biểu mẫu theo ba kiểu, gửi link, xem câu trả lời và tải tệp PDF để in.
**Architecture:** Dịch vụ Go nhỏ trong `forms/` giữ form, câu trả lời và tệp bằng tệp trên máy nhà. App đọc và ghi qua `/api/forms`. PDF là trang in của chính app, mở bằng Chromium với một vé dùng một lần.
**Tech stack:** Go chỉ dùng thư viện chuẩn, `go test`; React 18, TypeScript, Vite; Chromium của Alpine; kiểm giao diện bằng `fe-ui-check.mjs`.
**SPEC nguồn:** `wiki/sources/draft/241226-form-builder-be-fe.md` (đã duyệt 24/12/2026)

## Origin
- **SPEC:** `wiki/sources/draft/241226-form-builder-be-fe.md`
- **Commit:** _(verify-before-commit điền)_

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Biểu mẫu không đọc và không ghi database này.
- Không khởi động lại backend, không đổi mount của container đang chạy.
- Không đưa câu trả lời, mật khẩu hay tệp người ta gửi vào repo, vì repo công khai.
- Chuỗi hiển thị đi qua `t()` (FE-I04). Trang mới phải có trong `rooms.ts` (FE-A14). Không thứ gì cử động mãi (FE-P10). Nút trên điện thoại cao ít nhất 44 px.
- `gate.sh` phải PASS trước khi đưa lên. Giữ bản cũ ở `:rollback`.
- Không gửi nội dung form hay câu trả lời ra dịch vụ ngoài.

## File structure
- Tạo `forms/model.go`: hình dạng form và câu trả lời, kiểm form, kiểm lại câu trả lời.
- Tạo `forms/store.go`: đọc, ghi, dọn tệp bỏ dở, chép dự phòng, khôi phục.
- Tạo `forms/guard.go`: khóa chủ nhà và giới hạn số lần. `forms/files.go`: loại tệp được nhận. `forms/csv.go`: bảng tính. `forms/pdf.go`: gọi Chromium. `forms/main.go`: các địa chỉ.
- Tạo `forms/forms_test.go`: kiểm cả dịch vụ qua HTTP.
- Tạo `Dockerfile.forms`, `k8s/forms.yaml`. Sửa `nginx.conf`: thêm `location /api/forms`.
- Tạo `frontend/src/forms/model.ts` + `model.check.ts`: cùng hình dạng với `model.go`, các phép thêm, đổi loại, dời, chia phần, kiểm.
- Tạo `frontend/src/forms/api.ts`, `lang.ts`, `Field.tsx`, `AnswerForm.tsx`, `VisitPage.tsx`, `Pieces.tsx`, `Editors.tsx`, `FormPage.tsx`, `FormsPage.tsx`, `Answers.tsx`, `Paper.tsx`, `PrintPage.tsx` và các tệp CSS đi cùng.
- Sửa `frontend/src/routes.ts`, `AppRoutes.tsx`, `shell/rooms.ts`, `theme.ts`, `pages/HomePage.tsx`, `i18n/vi.json`, `i18n/en.json`, `scripts/fe-ui-check.mjs`, `RULES.md`, `wiki/concepts/UrlPathStandard.md`.

### Task 1: Dịch vụ giữ biểu mẫu

**Thoả:** FR-006, FR-009, FR-010, FR-014, FR-015

**Files:**
- Tạo: `forms/*.go`, `Dockerfile.forms`, `k8s/forms.yaml`
- Sửa: `nginx.conf`, ngay trước khối `# API`
- Test: `forms/forms_test.go`

**Interfaces:**
- Consumes: Secret `cozyroom-owner`, khóa `password`
- Produces, phần chủ nhà (header `X-Owner-Password`): `GET|POST /api/forms/mine`, `GET|PUT|DELETE /api/forms/mine/{id}`, `POST …/images`, `GET …/answers`, `DELETE …/answers/{answer}`, `GET …/csv`, `GET …/files/{file}`, `GET …/pdf?mode=ink|color&answer=`, `GET /api/forms/backups`, `POST /api/forms/backups/{day}`
- Produces, phần người có link: `GET|POST /api/forms/f/{code}`, `POST …/files?name=`, `GET …/images/{image}`, `GET …/pdf?mode=`; trang in: `GET|POST /api/forms/print/{ticket}`, `GET …/files/{file}`
- Lỗi luôn là `{"error": "<từ>"}`; câu trả lời sai là 422 `{"error":"answers","bad":{"<id câu>":"need|low|high|few|many|form|rows|cell|file"}}`

**Depends:** —
**Verify:** `docker run --rm -v "$PWD/forms":/src -w /src golang:alpine go test ./...`

- [x] **Step 1: viết test fail**, ví dụ người ngoài không đọc được câu trả lời:

```go
for _, p := range []string{link + "/answers", "/api/forms/f/" + f.ID, "/api/forms/f/" + f.ID + "/answers"} {
	if w := a.do("GET", p, nil); w.Code != 404 {
		t.Fatalf("%s answers a visitor: %d", p, w.Code)
	}
}
```

- [x] **Step 2: chạy `go test ./...`**, mong đợi FAIL `undefined: newServer`.
- [x] **Step 3: viết dịch vụ**, chạy lại, mong đợi `ok  cozyroom/forms`.
- [x] **Step 4: thêm `location /api/forms`** trỏ `http://forms.cozyroom-k8s.svc.cluster.local:8090` qua biến, để dịch vụ tắt thì chỉ biểu mẫu báo 502; `nginx -t` báo `test is successful`.
- [x] **Step 5: commit** `feat(forms): service that keeps forms, answers and files`.

### Task 2: Soạn, xem thử và trả lời một form

**Thoả:** FR-001, FR-002, FR-003, FR-004, FR-005, FR-007, FR-008

**Files:**
- Tạo: `frontend/src/forms/model.ts`, `model.check.ts`, `api.ts`, `lang.ts`, `Field.tsx`, `AnswerForm.tsx`, `VisitPage.tsx`, `Pieces.tsx`, `Editors.tsx`, `FormPage.tsx`, `FormsPage.tsx`, `forms.css`, `editors.css`
- Sửa: `routes.ts`, `AppRoutes.tsx`, `shell/rooms.ts`, `theme.ts`, `pages/HomePage.tsx`, `i18n/*.json`
- Test: `frontend/src/forms/model.check.ts`

**Interfaces:**
- Consumes: các địa chỉ của Task 1
- Produces: `type Item`, `type Form`, `make(type, t): Item`, `retype(item, type, t): Item`, `parts(form): Part[]`, `check(item, vals): Bad | null`, `wearLook(theme): Promise<() => void>`, `<AnswerForm form vals onVals way preview onSend/>`

**Depends:** Task 1
**Verify:** `cd frontend && node src/forms/model.check.ts && npx tsc --noEmit -p . && node scripts/fe-static.mjs`

- [x] **Step 1: viết `model.check.ts` trước**: đổi loại câu giữ lại lựa chọn đã viết, dời câu, chia phần theo tiêu đề, và `check` trả cùng từ lỗi với `model.go`:

```ts
eq(retype({ id: 'a', type: 'one', title: 'Món', opts: ['Lẩu', 'Nướng'] }, 'drop', t).opts, ['Lẩu', 'Nướng'])
eq(check({ id: 'a', type: 'many', title: '', opts: ['A', 'B'], min: 2 }, { a: ['A'] }), 'few')
```

- [x] **Step 2: chạy** `node src/forms/model.check.ts`, mong đợi FAIL `Cannot find module`.
- [x] **Step 3: viết model, ba kiểu soạn, trang trả lời**, chạy lại lệnh Verify, mong đợi không lỗi.
- [x] **Step 4: commit** `feat(forms): editor in three styles and the answer page`.

### Task 3: Xem câu trả lời

**Thoả:** FR-011

**Files:**
- Tạo: `frontend/src/forms/Answers.tsx`, `answers.css`, `sum.ts`, `sum.check.ts`

**Interfaces:**
- Consumes: `GET …/answers`, `DELETE …/answers/{answer}`, `GET …/csv`, `GET …/files/{file}`
- Produces: `sum(item, answers): { label: string; n: number }[]`

**Depends:** Task 2
**Verify:** `cd frontend && node src/forms/sum.check.ts`

- [x] **Step 1: viết `sum.check.ts`**: `eq(sum(q, [{ a: ['A'] }, { a: ['A', 'B'] }]), [{ label: 'A', n: 2 }, { label: 'B', n: 1 }])`; chạy, mong đợi FAIL.
- [x] **Step 2: viết `sum.ts`** rồi trang xem: tổng hợp từng câu bằng thanh ngang có số, từng người, xóa, tải CSV. Chạy lại, mong đợi PASS.
- [x] **Step 3: commit** `feat(forms): answers, summary and CSV`.

### Task 4: Tệp PDF

**Thoả:** FR-012, FR-013

**Files:**
- Tạo: `frontend/src/forms/Paper.tsx`, `paper-sheet.css`, `PrintPage.tsx`
- Test: `frontend/scripts/forms-e2e.mjs`

**Interfaces:**
- Consumes: `GET /api/forms/print/{ticket}` trả `{form, answer, mode}`; gọi `POST` cùng địa chỉ khi đã chia trang xong
- Produces: `<Paper form answer mode onPages/>`, dùng chung cho bản xem trước trong trang soạn và cho trang in

**Depends:** Task 2
**Verify:** `node frontend/scripts/forms-e2e.mjs` in `PASS`

- [x] **Step 1: viết `forms-e2e.mjs`**: chạy dịch vụ thật trong container với dữ liệu tạm, tạo form 20 câu, gửi câu trả lời, tải PDF hai kiểu, kiểm khổ A4 và thời gian dưới 10 giây. Mong đợi FAIL khi chưa có trang in.
- [x] **Step 2: viết trang in**: đo chiều cao từng câu, câu nào không vừa thì sang tờ sau. Chạy lại, mong đợi PASS.
- [x] **Step 3: commit** `feat(forms): A4 PDF, ink saving and colour`.

### Task 5: Canh và đưa lên

**Thoả:** FR-004, FR-007, FR-012, FR-015

**Files:**
- Sửa: `frontend/scripts/fe-ui-check.mjs`, `frontend/scripts/gate.sh`, `frontend/RULES.md`, `llmwiki/wiki/concepts/UrlPathStandard.md`

**Interfaces:**
- Consumes: mọi trang ở Task 2 đến Task 4
- Produces: luật FE-B01 (ba kiểu soạn cùng một form), FE-B02 (trang trả lời mặc giao diện của form, trả lại giao diện của khách), FE-B03 (tờ in không cắt đôi câu hỏi), mỗi luật có tự thử

**Depends:** Task 1, Task 2, Task 3, Task 4
**Verify:** `bash frontend/scripts/gate.sh 100.88.197.64:5000/cozyroom-frontend:next` in `GATE: PASS`

- [x] **Step 1: viết ba phép kiểm kèm lỗi cố ý**, chạy `--self-test`, mong đợi mỗi phép báo `caught`.
- [x] **Step 2: chạy cả `gate.sh`**, mong đợi `GATE: PASS`.
- [x] **Step 3: đưa dịch vụ lên trước, app sau**; tắt thử dịch vụ rồi mở Nhạc và Sách, mong đợi vẫn chạy; bật lại.
- [x] **Step 4: commit** `feat(forms): checks and rollout`.
