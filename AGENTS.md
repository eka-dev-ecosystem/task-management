# Agent Operational Guidelines & Proactive Task Management

## 1. Autonomous Task Tracking with `task-management` MCP
Whenever working on any user request (feature, bug fix, UI enhancement, refactoring):
1. **Always search existing tasks first**: Run `list_tasks` with project ID and keywords to prevent duplicate tasks.
2. **Adopt or Auto-Create**:
   - If an active task matches the request, adopt it and set status to `in_progress`.
   - If no task exists and the request is substantive, auto-create a task with descriptive title, subtasks, tags, and project ID (`2` for Task-management, `9` for Cyber, `8` for F-Tracker, etc.).
3. **Auto-Complete upon Resolution**:
   - When implementation is completed, verified, and committed/pushed, automatically invoke `log_task_progress` to mark the task and its subtasks as `done`.
   - The user does NOT need to explicitly request task creation or updates.

## 2. Quality Gates
- **iOS**: Always verify with `xcodebuild -project ios/TaskManagement.xcodeproj -scheme TaskManagement -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build`.
- **Backend**: Always verify Go code compilation and tests.
- **Frontend**: Verify with `npm run build` or typecheck where appropriate.

## 3. QA & Testing Task Rules
*(Panduan lengkap, contoh baik vs hindari, dan format template parent/subtask ada di `.agents/rules/qa-testing-tasks.md`.)*
1. **Auto-Create QA Task Setelah Selesai**:
   - Setiap kali implementasi fitur/bugfix selesai diverifikasi dan di-commit/push, cek dulu apakah task QA serupa sudah ada via `list_tasks`. Jika belum ada (untuk perubahan yang menyentuh UI/user flow), otomatis buatkan 1 parent task QA manual di `task-management` MCP (`status: "todo"`, `tags: ["testing", "qa", ...]`) pada `project_id` repo ini (`2` untuk Task-management).
2. **DILARANG Memasukkan Tes Backend / API / DB / MCP ke Task User**:
   - Jangan pernah menuliskan item seperti test endpoint API, `curl`, cek status HTTP `200`/`400`/`403`/`404`/`422`, unit test, migrasi DB, atau test MCP tool di dalam task maupun subtask QA.
   - Semua lapisan teknis (termasuk verifikasi penolakan API seperti `403` pada `POST/PUT/DELETE`, Backend, DB, unit/integration test, MCP, lint, dan build) wajib **dites dan diverifikasi langsung oleh agent sendiri**, lalu cukup cantumkan ringkasan singkat hasil verifikasinya di `Catatan Verifikasi Agent` di deskripsi **parent task**.
3. **Pisahkan Parent Task & Detail per Subtask (Jangan Menumpuk di Main Task)**:
   - **Deskripsi Parent Task** WAJIB ringkas: hanya berisi (1) ringkasan cakupan fitur/perubahan yang dites, (2) detail **Seed Data / Akun Uji / Cara Reset** (bila ada), dan (3) **`Catatan Verifikasi Agent`** di bagian paling bawah. **JANGAN** menaruh langkah *step-by-step* di deskripsi parent task.
   - **Subtasks (1 Subtask = 1 Skenario / Platform)**: seluruh langkah *step-by-step* granular **WAJIB ditaruh di dalam field `description` masing-masing subtask** (isi via `create_subtask` atau `update_subtask` setelah membuat parent task).
4. **Wajib Step-by-Step Granular & Berbasis User Flow (100% UI) di Deskripsi Subtask**:
   - Setiap `description` subtask wajib memakai jalur navigasi eksak (`Menu -> Submenu -> Modal/Form` + URL Web bila ada), label field/tab/tombol/opsi persis dari i18n/UI repo (**EN / ID**), nilai input contoh konkret, serta format **`Aksi -> Pastikan ...`** (perilaku otomatis/dependensi UI, validasi/`disabled`, kasus negatif/role terbatas, dan Light/Dark Mode & EN/ID).
5. **Siapkan Seed Data / Mid-Flow State Jika Perlu**:
   - Jika pengujian membutuhkan data awal atau kondisi **di tengah proses** (misal status sudah `paid`/`pending`, akun sudah/belum KYC, data sudah banyak, subtask sudah `skipped`, dll.), agent wajib membuatkan dan menjalankan **seed data / data dummy / akun uji** (khusus environment lokal/dev/staging) serta menuliskan detail ID/akun/cara reset-nya di deskripsi **parent task** supaya user bisa langsung test tanpa setup manual dari nol.
