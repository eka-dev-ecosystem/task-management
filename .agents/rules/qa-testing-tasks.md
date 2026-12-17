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
  - Test endpoint API (`GET`/`POST`/`PUT`/`DELETE`), `curl`, Postman, atau validasi status HTTP (`200`, `400`, `404`, `422`)
  - Menjalankan migrasi DB secara manual (kecuali memang ada langkah operasional khusus di luar deploy standar), mengecek kolom DB, unit test, integration test, atau test MCP tool
- Semua lapisan teknis (Backend, API, DB, unit/integration test, MCP tool, linting, dan compile/build) **wajib dites dan diverifikasi langsung oleh agent sendiri** sebelum task ditandai selesai.
- Cukup cantumkan ringkasan singkat hasil verifikasi teknis tersebut di bagian catatan paling bawah deskripsi task QA (atau di ringkasan akhir chat).

## 3. Wajib Step-by-Step & Berbasis User Flow (100% UI)
Tulis setiap skenario pengujian dengan struktur yang mudah diikuti langsung oleh pengguna akhir:
- **Prasyarat / Akun / Data Uji / URL** *(jika diperlukan)*
- **Yang harus dilakukan**: halaman/menu apa yang dibuka, tombol apa yang diklik, input apa yang diisi, dan edge case UI apa yang diuji (termasuk Light Mode & Dark Mode bila relevan)
- **Hasil yang diharapkan**: perubahan tampilan, badge, notifikasi/toast, atau sinkronisasi yang harus terlihat di layar
- **Subtasks Checklist**: pecah menjadi butir konkret per skenario/platform (**Web**, **iOS**, **Android**, **Widget**, **Cross-Platform Sync**) agar user bisa mencentang progres pengujian dengan cepat.

## 4. Siapkan Seed Data / Mid-Flow State Jika Perlu
- Apabila pengujian membutuhkan data awal atau kondisi **di tengah proses (mid-flow state)** — misalnya transaksi sudah `paid`/`pending`, akun sudah/belum verifikasi, item berjumlah banyak, subtask sudah berstatus `skipped`, atau task sudah memiliki beberapa komentar terbuka/resolved — **agent wajib membuatkan dan menjalankan seed data / data dummy / akun uji** *(khusus untuk environment lokal/dev/staging, jangan pernah menyentuh data produksi tanpa izin)*.
- Tuliskan detail ID record, judul data uji, kredensial akun dummy (jika ada), serta cara reset/cleanup di bagian atas deskripsi task QA agar user dapat langsung melakukan testing tanpa setup manual dari nol.

---

## Format Template Deskripsi Task QA

```markdown
### Prasyarat & Data Uji (Jika Ada)
- URL / App: ...
- Seed Data / Akun Uji: Task `#...` / user `...` (kondisi: ...)

### 1. [Nama Skenario / Fitur] ([Platform])
- **Yang harus dilakukan**:
  1. Buka menu/halaman `...`
  2. Klik tombol `...`, lalu isi `...`
  3. Uji edge case `...` (Light & Dark Mode)
- **Hasil yang diharapkan**:
  - Tampilan/perilaku `...` muncul dengan benar.

> Catatan Verifikasi Agent: Go tests (`go test`), Frontend (`npm run lint && npm run build`), dan iOS build (`xcodebuild`) telah diverifikasi langsung oleh agent dan lulus.
```
