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
1. **Auto-Create QA Task Setelah Selesai**:
   - Setiap kali implementasi fitur/bugfix selesai diverifikasi dan di-commit/push, cek dulu apakah task QA serupa sudah ada via `list_tasks`. Jika belum ada (untuk perubahan yang menyentuh UI/user flow), otomatis buatkan 1 task QA manual di `task-management` MCP (`status: "todo"`, `tags: ["testing", "qa", ...]`) pada `project_id` repo ini (`2` untuk Task-management).
2. **DILARANG Memasukkan Tes Backend / API / DB / MCP ke Task User**:
   - Jangan pernah menuliskan item seperti test endpoint API, `curl`, cek status HTTP 200/400, unit test, migrasi DB, atau test MCP tool di dalam task QA.
   - Semua lapisan teknis (Backend, API, DB, unit/integration test, MCP, build) wajib **dites dan diverifikasi langsung oleh agent sendiri**, lalu cukup cantumkan ringkasan singkat hasil verifikasinya sebagai catatan di deskripsi task QA.
3. **Wajib Step-by-Step & Berbasis User Flow (100% UI)**:
   - Setiap skenario uji harus ditulis dengan bahasa jelas dan berurutan:
     - **Prasyarat / Akun / Data Uji / URL** (jika perlu)
     - **Yang harus dilakukan**: halaman/menu apa yang dibuka, tombol apa yang diklik, input apa yang diisi, dan edge case UI apa yang dicoba (termasuk Light/Dark mode bila relevan)
     - **Hasil yang diharapkan**: perubahan visual/UX apa yang harus terlihat di layar
   - Pecah **subtasks** menjadi checklist konkret per skenario/platform (Web, iOS, Android, Widget, Cross-Platform Sync) agar mudah dicentang saat testing.
4. **Siapkan Seed Data / Mid-Flow State Jika Perlu**:
   - Jika pengujian membutuhkan data awal atau kondisi **di tengah proses** (misal status sudah `paid`/`pending`, akun sudah/belum KYC, data sudah banyak, subtask sudah `skipped`, dll.), agent wajib membuatkan dan menjalankan **seed data / data dummy / akun uji** (khusus environment lokal/dev/staging) serta menuliskan detail ID/akun/cara reset-nya di deskripsi task QA supaya user bisa langsung test tanpa setup manual dari nol.
