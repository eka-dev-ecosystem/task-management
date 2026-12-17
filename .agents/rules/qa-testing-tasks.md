---
description: Rules for creating manual QA & testing tasks in Task Hub MCP (UI-only, step-by-step, with mid-flow seed data; no backend/API/DB/MCP tests for the user)
trigger: always_on
globs: "**/*"
---

# QA & Testing Task Rules (UI-Only + Step-by-Step + Seed Data)

Aturan wajib saat membuat task QA/testing manual di `task-management` MCP setelah pekerjaan fitur atau bugfix selesai diverifikasi dan di-commit/push:

## 1. Auto-Create QA Task Setelah Selesai
- Cek terlebih dahulu via `list_tasks` (`project_id` sesuai repo, misalnya `2` untuk Task-management) agar tidak membuat task QA duplikat.
- Jika belum ada task QA aktif yang mencakup perubahan UI/user-flow terkait, otomatis buat **1 task QA manual** dengan:
  - `status`: `"todo"`
  - `tags`: `["testing", "qa", ...]` (tambahkan tag platform relevan seperti `"web"`, `"ios"`, `"android"`, `"widget"`)
  - `priority`: `"medium"` atau `"high"`
- Perubahan yang murni docs/rule/refactoring internal tanpa perubahan perilaku UI tidak perlu dibuatkan task QA.

## 2. DILARANG Memasukkan Tes Backend / API / DB / MCP ke Task User
- **Jangan pernah** menuliskan item untuk user seperti:
  - Test endpoint API (`GET`/`POST`/`PUT`/`DELETE`), `curl`, Postman, atau validasi status HTTP (`200`, `400`, `403`, `404`, `422`)
  - Menjalankan migrasi DB secara manual (kecuali memang ada langkah operasional khusus di luar deploy standar), mengecek kolom DB, unit test, integration test, atau test MCP tool
- Semua lapisan teknis (Backend, API, penolakan status HTTP seperti `403`/`422`, DB, unit/integration test, MCP tool, linting, dan compile/build) **wajib dites dan diverifikasi langsung oleh agent sendiri** sebelum task ditandai selesai.
- Cukup cantumkan ringkasan singkat hasil verifikasi teknis tersebut (termasuk cek penolakan API seperti `403`) di bagian `Catatan Verifikasi Agent` paling bawah deskripsi task QA (atau di ringkasan akhir chat).

## 3. Wajib Step-by-Step Granular & Berbasis User Flow (100% UI)
Tulis setiap skenario pengujian secara sangat rinci agar user tinggal mengikuti tanpa menebak-nebak:
- **Jalur Navigasi & URL Eksak**: tulis alur masuk lengkap memakai panah `->` (mis. `Settings -> Roles & Permissions -> Add/Edit Role`), serta path/URL eksak jika di Web (mis. `/inventory`).
- **Nama Elemen UI Persis dari Aplikasi (Bukan Generik)**: ambil label tab, field, placeholder, checkbox, toggle/switch, dropdown, opsi, badge, dan tombol langsung dari file i18n/UI di repo. Cantumkan label **EN / ID** jika aplikasi multi-bahasa (mis. tombol **`Add Comment` / `Kirim Komentar`**, checkbox **`Can be skipped (optional)` / `Dapat dilewati (opsional)`**). Dilarang menulis instruksi generik seperti *"isi form"* atau *"klik tombol simpan"*.
- **Nilai Input Contoh Konkret**: sertakan teks, angka, atau pilihan pasti yang harus diketik/dipilih user (mis. ketik `"Cek **bold** komentar"`, pilih opsi `General comment` / `Komentar umum`).
- **Format Langsung `Aksi -> Pastikan ...` (1 Langkah = 1 Ekspektasi Jelas)**:
  - **Perilaku otomatis / dependensi UI**: mis. centang X -> pastikan Y otomatis ikut tercentang / berubah.
  - **Validasi & state nonaktif (`disabled`)**: mis. biarkan field kosong -> pastikan tombol kirim nonaktif (`disabled`); saat status `Skipped` -> pastikan toggle/checkbox tidak dapat diklik.
  - **Kasus negatif / role / akses / guard**: mis. akun tanpa akses `X` -> pastikan menu tidak muncul di sidebar & akses langsung ke `/x` ditolak/redirect; akun hanya punya akses `view` -> pastikan tab A & B tampil, tetapi tombol C, D, E tidak tampil.
  - **State setelah aksi**: badge angka bertambah/berkurang, dialog konfirmasi muncul, empty state khusus tampil saat filter kosong, dan perubahan tetap bertahan setelah reload/tutup-buka jika relevan.
- **Prasyarat / Akun / Data Uji / URL** *(jika diperlukan)*: termasuk uji **Light Mode & Dark Mode** serta bahasa **EN / ID** bila relevan.
- **Subtasks Checklist Konkret**: pecah `subtasks` menjadi checklist per skenario/platform (**Web**, **iOS**, **Android**, **Widget**, **Cross-Platform Sync**) dengan judul spesifik yang mencerminkan skenario di deskripsi.

### Contoh Penulisan (Baik vs Hindari)
- **Hindari (terlalu umum)**:
  - `Buka pengaturan role, uji permission Inventory, pastikan tombol dan akses sesuai.`
- **Baik (granular & langsung bisa dieksekusi)**:
  - `Buka Settings -> Roles & Permissions -> Add/Edit Role: pastikan kategori Inventory tampil dengan 4 permission (inventory.view, inventory.create, inventory.edit, inventory.delete).`
  - `Centang inventory.create, inventory.edit, atau inventory.delete -> pastikan inventory.view otomatis ikut tercentang.`
  - `Uji akun tanpa inventory.view: pastikan menu Inventory tidak muncul di sidebar dan akses langsung ke /inventory ditolak/redirect.`
  - `Uji akun yang hanya memiliki inventory.view: pastikan bisa melihat tab Stock & Log serta tombol Export CSV, tetapi tombol Add Inventory, Adjust, Edit, dan Delete tidak tampil.`
  - *Catatan: Jangan tulis `(dan API POST/PUT/DELETE mengembalikan 403)` di langkah user — jalankan verifikasi `403` itu langsung oleh agent lalu cantumkan di `Catatan Verifikasi Agent` di bawah deskripsi.*

## 4. Siapkan Seed Data / Mid-Flow State Jika Perlu
- Apabila pengujian membutuhkan data awal atau kondisi **di tengah proses (mid-flow state)** — misalnya transaksi sudah `paid`/`pending`, akun sudah/belum verifikasi, item berjumlah banyak, subtask sudah `skipped`, atau task sudah memiliki beberapa komentar terbuka/resolved — **agent wajib membuatkan dan menjalankan seed data / data dummy / akun uji** *(khusus untuk environment lokal/dev/staging, jangan pernah menyentuh data produksi tanpa izin)*.
- Tuliskan detail ID record, judul data uji, kredensial akun dummy (jika ada), serta cara reset/cleanup di bagian atas deskripsi task QA agar user dapat langsung melakukan testing tanpa setup manual dari nol.

---

## Format Template Deskripsi Task QA

```markdown
### Prasyarat & Data Uji
- **URL / App**: ... (Web / iOS commit `...` / Android commit `...`)
- **Seed Data / Akun Uji**: Task `#...` / akun `...` (kondisi: ..., cara reset: ...)

### 1. [Nama Skenario / Fitur] ([Platform])
- **Lokasi**: `Menu -> Submenu -> Modal/Sheet/Tab` (URL: `/...` jika Web)
1. Buka `...` -> pastikan elemen/tab/field **`Label EN` / `Label ID`** tampil dengan state awal `...`.
2. Ketik/pilih nilai konkret `"..."` di field **`Label Field`** -> pastikan perilaku otomatis / validasi `...`.
3. Uji kasus negatif / state nonaktif / role terbatas (`...`) -> pastikan tombol/menu `...` tidak tampil atau nonaktif (`disabled`), serta akses langsung ke `/...` ditolak.
4. Uji tampilan **Light Mode & Dark Mode** serta bahasa **EN <-> ID** -> pastikan kontras teks, badge, dan layout rapi.

> **Catatan Verifikasi Agent**: Backend/API (termasuk penolakan `403`/`422`), DB, unit test (`go test`), Frontend (`npm run lint && npm run build`), iOS (`xcodebuild`), dan Android (`./gradlew assembleDebug`) telah diverifikasi langsung oleh agent dan lulus.
```
