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
3. **Automated E2E Sebagai Bukti Fungsional (Agent-Run, Lintas Stack)**:
   - Sebelum membuat task QA untuk user, agent wajib menjalankan **automated E2E test paling ringan & relevan sesuai stack repo** (mis. Web: Playwright; Mobile Kotlin/Swift/Flutter: Maestro, Espresso, XCUITest, atau `integration_test`).
   - Jalankan **spesifik test untuk fitur/perubahan terkait saja** agar cepat dan efisien, mencakup *happy path*, validasi utama, dan kasus negatif/role terbatas.
   - Simpan bukti eksekusi (ringkasan pass/fail + path screenshot/report *key state* saja) dan cantumkan di **`Catatan Verifikasi Agent`** pada deskripsi **parent task**.
   - Jika repo belum memiliki runner E2E, tulis secara eksplisit di `Catatan Verifikasi Agent` bahwa E2E belum tersedia beserta alternatif verifikasi teknis yang sudah dijalankan (jangan pernah mengklaim E2E lulus jika tidak dijalankan).
4. **Pisahkan Parent Task & Detail per Subtask (Jangan Menumpuk di Main Task)**:
   - **Deskripsi Parent Task** WAJIB ringkas: hanya berisi (1) ringkasan cakupan fitur/perubahan yang dites, (2) detail **Seed Data / Akun Uji Independen / Cara Reset Mandiri** (bila ada), dan (3) **`Catatan Verifikasi Agent`** di bagian paling bawah (berisi hasil tes teknis + bukti pass/fail & path screenshot/report E2E). **JANGAN** menaruh langkah *step-by-step* di deskripsi parent task.
   - **Subtasks (1 Subtask = 1 Skenario / Platform)**: pecah per skenario utama/role/platform (Web, iOS, Android, Widget, Cross-Platform Sync). Fokuskan subtask user pada **Core Happy Path & UI/UX Review** (kenyamanan alur, keterbacaan, responsivitas, Light/Dark Mode, EN/ID, dan kejelasan *feedback* visual). Seluruh langkah *step-by-step* granular **WAJIB ditaruh di dalam field `description` masing-masing subtask** (isi via `create_subtask` atau `update_subtask` setelah membuat parent task).
5. **Wajib Step-by-Step Granular & Berbasis User Flow (100% UI) di Deskripsi Subtask**:
   - Setiap `description` subtask wajib memakai jalur navigasi eksak (`Menu -> Submenu -> Modal/Form` + URL Web bila ada), label field/tab/tombol/opsi persis dari i18n/UI repo (**EN / ID**), nilai input contoh konkret, serta format **`Aksi -> Pastikan ...`** (perilaku otomatis/dependensi UI, validasi/`disabled`, kasus negatif/role terbatas bila relevan, Light/Dark Mode, EN/ID, dan kenyamanan UX).
6. **Siapkan Seed Data / Mid-Flow State yang Independen**:
   - Jika pengujian membutuhkan data awal atau kondisi **di tengah proses** (misal status sudah `paid`/`pending`, akun sudah/belum KYC, data sudah banyak, subtask sudah `skipped`, dll.), agent wajib membuatkan dan menjalankan **seed data / data dummy / akun uji** (khusus environment lokal/dev/staging).
   - **Wajib Independen & Terisolasi**: JANGAN menggunakan ulang (reuse) akun uji, ID, atau seed data dari task QA sebelumnya, dan jangan menanam seed di akun utama user. Buat data/akun baru yang unik khusus untuk task ini (prefix/suffix fitur, mis. `qa_<fitur>_<role>@test.local`) serta cantumkan detail ID/akun unik dan cara reset mandiri (khusus data task ini saja) di deskripsi **parent task**.
