---
description: Rules for creating manual QA & testing tasks in Task Hub MCP (UI-only Core Happy Path & UI/UX review, agent-run automated E2E proof, concise parent task, granular step-by-step per subtask description, independent isolated seed data; no backend/API/DB/MCP tests for the user)
trigger: always_on
globs: "**/*"
---

# QA & Testing Task Rules (UI-Only + E2E Bukti Agent + Parent Ringkas + Seed Independen)

Aturan wajib saat membuat task QA/testing manual di `task-management` MCP setelah pekerjaan fitur atau bugfix selesai diverifikasi dan di-commit/push:

## 1. Auto-Create QA Task Setelah Selesai
- Cek terlebih dahulu via `list_tasks` (`project_id` sesuai repo, misalnya `2` untuk Task-management) agar tidak membuat task QA duplikat.
- Jika belum ada task QA aktif yang mencakup perubahan UI/user-flow terkait, otomatis buat **1 parent task QA manual** dengan:
  - `status`: `"todo"`
  - `tags`: `["testing", "qa", ...]` (tambahkan tag platform relevan seperti `"web"`, `"ios"`, `"android"`, `"widget"`)
  - `priority`: `"medium"` atau `"high"`
- Perubahan yang murni docs/rule/refactoring internal tanpa perubahan perilaku UI tidak perlu dibuatkan task QA.

## 2. DILARANG Memasukkan Tes Backend / API / DB / MCP ke Task User
- **Jangan pernah** menuliskan item untuk user seperti:
  - Test endpoint API (`GET`/`POST`/`PUT`/`DELETE`), `curl`, Postman, atau validasi status HTTP (`200`, `400`, `403`, `404`, `422`)
  - Menjalankan migrasi DB secara manual (kecuali memang ada langkah operasional khusus di luar deploy standar), mengecek kolom DB, unit test, integration test, atau test MCP tool
  - Larangan ini berlaku baik di **parent task** maupun di **setiap subtask**.
- Semua lapisan teknis (termasuk verifikasi penolakan API seperti `403` pada `POST/PUT/DELETE`, Backend, DB, unit/integration test, MCP tool, lint, dan build) **wajib dites dan diverifikasi langsung oleh agent sendiri**, lalu cukup cantumkan ringkasan singkat hasil verifikasinya di bagian **`Catatan Verifikasi Agent`** pada deskripsi **parent task**.

## 3. Automated E2E Sebagai Bukti Fungsional (Agent-Run, Lintas Stack)
- Sebelum membuat task QA untuk user, agent wajib menjalankan **automated E2E test paling ringan & relevan sesuai stack repo** (mis. Web: Playwright; Mobile Kotlin/Swift/Flutter: Maestro, Espresso, XCUITest, atau `integration_test`).
- Jalankan **spesifik test untuk fitur/perubahan terkait saja** agar cepat dan efisien, mencakup *happy path*, validasi utama, dan kasus negatif/role terbatas.
- Simpan bukti eksekusi (ringkasan **pass/fail** + path **screenshot/report *key state* saja**) dan cantumkan di **`Catatan Verifikasi Agent`** pada deskripsi **parent task**.
- Jika repo belum memiliki runner E2E, tulis secara eksplisit di **`Catatan Verifikasi Agent`** bahwa E2E belum tersedia beserta alternatif verifikasi teknis yang sudah dijalankan (**jangan pernah mengklaim E2E lulus jika tidak dijalankan**).

## 4. Pisahkan Parent Task & Detail per Subtask (Jangan Menumpuk di Main Task)
- **Deskripsi Parent Task**: WAJIB **ringkas**. Hanya berisi:
  1. Ringkasan cakupan fitur/perubahan yang dites.
  2. Detail **Seed Data / Akun Uji Independen / Cara Reset Mandiri** (bila ada).
  3. **`Catatan Verifikasi Agent`** di bagian paling bawah (hasil tes teknis + bukti pass/fail & path screenshot/report E2E).
  - **JANGAN** menaruh langkah-langkah pengujian (*step-by-step*) di deskripsi parent task.
- **Subtasks (1 Subtask = 1 Skenario / Platform)**:
  - Pecah pengujian menjadi beberapa `subtasks` konkret (mis. per skenario utama, per role, atau per platform: **Web**, **iOS**, **Android**, **Widget**, **Cross-Platform Sync**).
  - Karena edge case & penolakan teknis sudah dibuktikan lewat E2E agent, fokuskan subtask user pada **Core Happy Path & UI/UX Review** (kenyamanan alur, keterbacaan, responsivitas, Light/Dark Mode, EN/ID, dan kejelasan *feedback* visual).
  - Seluruh langkah *step-by-step* yang granular **WAJIB ditaruh di dalam field `description` masing-masing subtask**, bukan di parent task.
- **Alur MCP**: Karena `create_task` hanya menerima array judul string pada `subtasks`, buat parent task terlebih dahulu lalu isi field `description` tiap subtask memakai `create_subtask` atau `update_subtask`.

## 5. Wajib Step-by-Step Granular & Berbasis User Flow (100% UI) di Deskripsi Subtask
Setiap `description` subtask wajib ditulis sangat rinci agar user tinggal mengikuti tanpa menebak:
- **Jalur Navigasi & URL Eksak**: tulis alur masuk lengkap memakai panah `->` (mis. `Settings -> Roles & Permissions -> Add/Edit Role`), serta path/URL eksak jika di Web (mis. `/inventory`).
- **Nama Elemen UI Persis dari Aplikasi (EN / ID)**: sebutkan label tab, field, placeholder, checkbox, switch/toggle, dropdown, opsi, badge, dan tombol persis sesuai i18n/UI di repo. Dilarang menulis instruksi generik seperti *"isi form"* atau *"klik tombol simpan"*.
- **Nilai Input Contoh Konkret**: sertakan teks, angka, atau pilihan pasti yang harus diketik/dipilih user (mis. ketik `"Cek **bold** komentar"`, pilih opsi `"General comment"` / `"Komentar umum"`).
- **Format `Aksi -> Pastikan ...` (1 Langkah = 1 Ekspektasi Jelas)**:
  - **Perilaku otomatis / dependensi UI**: mis. centang X -> pastikan Y otomatis ikut tercentang / berubah.
  - **Validasi & state nonaktif (`disabled`)**: mis. biarkan field kosong -> pastikan tombol kirim nonaktif (`disabled`); saat status `Skipped` -> pastikan toggle/checkbox tidak dapat diklik.
  - **Kasus negatif / role / akses terbatas (bila relevan)**: mis. akun tanpa akses `X` -> pastikan menu tidak tampil di sidebar & akses langsung ke `/x` ditolak/redirect; akun hanya punya akses `view` -> pastikan tab A & B tampil, tetapi tombol C, D, E tidak tampil.
  - **Edge case tampilan & UX**: Light Mode & Dark Mode, bahasa **EN <-> ID**, kenyamanan alur, keterbacaan, spacing, responsivitas, dan kejelasan *feedback* visual.

### Contoh Isi `description` Subtask (Baik vs Hindari)
- **Hindari (terlalu umum / ditaruh di parent)**:
  - `Buka pengaturan role, uji permission Inventory, pastikan tombol dan akses sesuai.`
- **Baik (granular & ditaruh di `description` subtask)**:
  - `Buka Settings -> Roles & Permissions -> Add/Edit Role: pastikan kategori Inventory tampil dengan 4 permission (inventory.view, inventory.create, inventory.edit, inventory.delete).`
  - `Centang inventory.create, inventory.edit, atau inventory.delete -> pastikan inventory.view otomatis ikut tercentang.`
  - `Uji akun tanpa inventory.view: pastikan menu Inventory tidak muncul di sidebar dan akses langsung ke /inventory ditolak/redirect.`
  - `Uji akun yang hanya memiliki inventory.view: pastikan bisa melihat tab Stock & Log serta tombol Export CSV, tetapi tombol Add Inventory, Adjust, Edit, dan Delete tidak tampil.`
  - *Catatan: Jangan tulis `(dan API POST/PUT/DELETE mengembalikan 403)` di langkah user — jalankan verifikasi `403` itu langsung oleh agent lalu cantumkan di `Catatan Verifikasi Agent` pada deskripsi parent task.*

## 6. Siapkan Seed Data / Mid-Flow State yang Independen
- Apabila pengujian membutuhkan data awal atau kondisi **di tengah proses (mid-flow state)** — misalnya transaksi sudah `paid`/`pending`, akun sudah/belum KYC, data sudah banyak, subtask sudah `skipped`, atau task sudah memiliki komentar terbuka/resolved — **agent wajib membuatkan dan menjalankan seed data / data dummy / akun uji** *(khusus untuk environment lokal/dev/staging, jangan pernah menyentuh data produksi tanpa izin)*.
- **Wajib Independen & Terisolasi**: **JANGAN** menggunakan ulang (*reuse*) akun uji, ID, atau seed data dari task QA sebelumnya, dan **JANGAN** menanam seed data di akun utama milik user. Buat data/akun yang baru dan unik khusus untuk task tersebut (gunakan prefix/suffix sesuai nama fitur, mis. `qa_<fitur>_<role>@test.local` atau `qa.<fitur>.<role>@taskhub.test`) agar pengujian tidak saling bentrok antar task.
- Tuliskan detail ID record, judul data uji, kredensial akun unik, serta **cara reset/cleanup mandiri (khusus data task ini saja, bukan reset global)** di deskripsi **parent task** supaya user bisa langsung test tanpa setup manual dari nol.

---

## Format Template Deskripsi Parent Task (Ringkas)

```markdown
### Cakupan Pengujian
Ringkasan singkat fitur/perubahan yang diuji. Fokus subtask user pada **Core Happy Path & UI/UX Review**. Detail langkah *step-by-step* tersedia di deskripsi masing-masing subtask.

### Prasyarat & Data Uji (Seed Data Independen)
- **URL / App**: ... (Web / iOS commit `...` / Android commit `...`)
- **Akun Uji Unik (terisolasi khusus task ini)**: `qa.<fitur>.<role>@taskhub.test` / `...`
- **Seed Data / Mid-Flow State**: Task `#...`, Note `#...` (kondisi awal: ...)
- **Cara Reset / Cleanup Mandiri (khusus data task ini)**:
  ```sql
  DELETE FROM users WHERE LOWER(email) = 'qa.<fitur>.<role>@taskhub.test';
  ```

> **Catatan Verifikasi Agent**:
> - **Automated E2E**: `PASS` / `FAIL` / **Belum tersedia** — spec: `...`, bukti screenshot/report: `...` (bila belum tersedia, sebutkan alternatif verifikasi yang dijalankan).
> - **Verifikasi Teknis**: Backend/API (termasuk penolakan `403`/`422`), DB, unit test (`go test`), Frontend (`npm run lint && npm run build`), iOS (`xcodebuild`), Android (`./gradlew assembleDebug`).
```

## Format Template `description` per Subtask (Granular Step-by-Step)

```markdown
**Lokasi**: `Menu -> Submenu -> Modal/Sheet/Tab` (URL: `/...` jika Web)
**Akun Uji**: `qa.<fitur>.<role>@taskhub.test` / `...`

1. Buka `...` -> pastikan elemen/tab/field **`Label EN` / `Label ID`** tampil dengan state awal `...`.
2. Ketik/pilih nilai konkret `"..."` di field **`Label Field`** -> pastikan perilaku otomatis / validasi `...`.
3. Uji kasus negatif / state nonaktif / role terbatas (`...`) bila relevan -> pastikan tombol/menu `...` tidak tampil atau nonaktif (`disabled`), serta akses langsung ke `/...` ditolak.
4. Uji **Light Mode & Dark Mode**, bahasa **EN <-> ID**, serta kenyamanan UX (*feedback* visual, keterbacaan, spacing, dan responsivitas).
```
