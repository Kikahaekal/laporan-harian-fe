# AGENTS.md — Frontend Web Admin (`laporan-harian-fe`)

Dokumen ini adalah panduan kerja wajib bagi seluruh AI coding agent saat bekerja di repository **Frontend Web Admin (`laporan-harian-fe`)**.

---

## 1. Integrasi Knowledge Base Terpusat (WAJIB BACA DULU)

Repository ini merupakan bagian dari sistem 3-client **Pinang Maju Sejahtera (PMS)**.
**Sebelum membaca luas atau mengubah kode apa pun**, baca sumber kebenaran terpusat di:
- **Master Governance:** [../project-knowledge/AGENTS.md](../project-knowledge/AGENTS.md)
- **Navigasi Dokumen:** [../project-knowledge/README.md](../project-knowledge/README.md)
- **Ringkasan Frontend:** [../project-knowledge/repositories/frontend.md](../project-knowledge/repositories/frontend.md)
- **Kontrak API & Auth:** [../project-knowledge/api/authentication.md](../project-knowledge/api/authentication.md), [endpoints.md](../project-knowledge/api/endpoints.md), [response-formats.md](../project-knowledge/api/response-formats.md)
- **Known Issues & Backlog:** [../project-knowledge/development/known-issues.md](../project-knowledge/development/known-issues.md)

---

## 2. Global AI Working Rules (Ringkasan Mengikat dari `project-knowledge/AGENTS.md`)

Seluruh aturan global di [../project-knowledge/AGENTS.md](../project-knowledge/AGENTS.md) berlaku penuh di repository ini:
1. **No Assumptions:** Dilarang mengarang endpoint, field JSON, atau aturan bisnis; verifikasi di kode `laporan-harian-fe` & `../laporan-be` atau tanyakan user.
2. **Scope Control:** Pahami scope & buat rencana; jangan mengubah di luar scope tanpa persetujuan.
3. **Code-Level Testing Only:** **Dilarang membuka browser, mengklik UI, atau menjalankan interaksi manual.** Gunakan static typecheck (`npm run typecheck`), inspeksi kode, dan unit test kode jika tersedia.
4. **Multiple Solution Analysis:** Untuk bug/error, jelaskan akar masalah dengan bukti, sajikan ≥ 2 alternatif solusi (plus/minus), rekomendasi, dan dampak modul lain sebelum eksekusi jika mengubah arsitektur/behavior.
5. **Preserve Existing Architecture:** Pertahankan pola React 19 + React Router 7 SPA (`ssr: false`), Tailwind v4, TypeScript strict, dan halaman per fitur di `app/pages/`.
6. **Backward Compatibility:** Pertimbangkan kompatibilitas ke backend `../laporan-be` dan data produksi yang ada.
7. **No Unnecessary Refactoring:** Jangan refaktor kode di luar scope.
8. **Verify Before Modify:** Periksa pemanggilan fungsi, tipe data, dan API backend sebelum mengedit file.
9. **Dependency Management:** Jangan tambah/hapus/upgrade paket di `package.json` tanpa izin user.
10. **Database Safety:** Perhatikan dampak mutasi UI ke FK & data DB melalui endpoint backend.
11. **Security & Secrets:** Jangan pernah membaca/menyalin isi `.env` (khususnya key apa pun).
12. **Documentation Synchronization:** Setiap perubahan routing, kontrak payload FE↔BE, atau perilaku modul wajib diikuti update dokumen terkait di `../project-knowledge/`.
13. **Honest Reporting:** Laporkan secara jujur hasil test yang benar-benar dijalankan vs yang tidak dapat dijalankan.
14. **Git Commit Wajib & Git Safety (`[OWNER DIRECTIVE]` 2026-12-01):** Setiap pekerjaan yang sudah selesai dan lolos `npm run typecheck` serta `npm run build` **wajib langsung dibuatkan `git commit`** (tanpa menunggu instruksi commit terpisah). Stage per path spesifik sesuai tugas (jangan `git add .`), pisahkan commit per tugas dengan pesan deskriptif, dan jangan men-stage `.env` atau artefak `build/`. **`git push` DILARANG** tanpa instruksi eksplisit user. `merge`, `rebase`, `reset`, atau menghapus perubahan lokal di luar scope task tetap dilarang tanpa persetujuan user.

---

## 3. Aturan & Guardrail Khusus Frontend (`laporan-harian-fe`)

1. **HTTP & CSRF Handling (`app/lib/axiosBe.ts`):**
   - Seluruh API request **wajib** memakai `apiBe` (`withCredentials: true`, `memoryCsrfToken` dari `/api/web/csrf-token`, auto-retry `419`).
   - **Jangan** mengimpor atau menghidupkan kembali `app/lib/axios.ts` (dead code).
2. **Halaman Aktif vs Deprecated (`[OWNER DIRECTIVE]`):**
   - Gunakan `LaporanTerpadu` (`/laporan`) + `WeeklyMonitorSection` dan `RekapBe` (`/rekap-be`) + `RekapBeDetail` sebagai modul laporan aktif.
   - **Jangan** mengembangkan atau mengandalkan `/edit` (`EditLaporan.tsx`) dan `/rekap` (`Rekap.tsx`) yang berstatus *deprecated*.
3. **Kontrak Peta & Koordinat (`MapPicker.tsx`, `OutletMap.tsx`, `Outlet.tsx`, `Dashboard.tsx`):**
   - `MapPicker.tsx` memakai `@react-google-maps/api`, namun Google Maps API key belum bisa didaftarkan karena kendala kartu kredit billing (`[OWNER CLARIFIED 2026-11-29]`). Jangan mengasumsikan `VITE_GOOGLE_MAPS_API_KEY` tersedia di produksi atau memaksa menghapus integrasi tanpa izin.
   - Selalu validasi koordinat terhadap string `"0.0000000"` (`Decimal(10,7)` Laravel dikirim sebagai string — `Boolean("0.0000000")` bernilai `true` di JS!).
4. **Master Item & Users (`Item.tsx`, `Users.tsx`):**
   - Waspadai bug `Item.tsx#L431` (`variant: ""` saat edit produk induk) agar tidak menghapus nama varian.
   - `Users.tsx` memakai `connected_sales_id`, dan ini **sudah sesuai aturan resmi Owner**: 1 akun pengantaran terikat ke 1 akun Sales TO; `area_category` **tidak** dipakai untuk routing. Jangan mengubah `Users.tsx` ke `area_category` (ADR-003 / **Opsi B** sudah dibatalkan — lihat [ADR-003](../project-knowledge/decisions/ADR-003-delivery-routing-connected-sales-vs-area-category.md), digantikan [ADR-007](../project-knowledge/decisions/ADR-007-delivery-routing-confirm-connected-sales.md)).
5. **Validasi Kode:** Jalankan `npm run typecheck` setelah perubahan TypeScript/React.

---

## 4. Workflow, Handover & Cross-Repository Rule

Ikuti **8-Step Context Loading**, **12-Step Task Execution Workflow**, dan **Final Handover Rule** di [../project-knowledge/AGENTS.md](../project-knowledge/AGENTS.md) serta [../project-knowledge/development/maintenance-workflow.md](../project-knowledge/development/maintenance-workflow.md):
- Baca [../project-knowledge/tasks/current-task.md](../project-knowledge/tasks/current-task.md) saat memulai sesi baru atau melanjutkan pekerjaan dari model AI lain.
- Setiap perubahan call `apiBe` atau struktur payload **wajib dicek silang** terhadap controller & `FormRequest` di `../laporan-be/` serta `../project-knowledge/api/`.
- Jangan mengedit `../laporan-be/` atau `../../pinang-maju-sejahtera/` secara otomatis kecuali masuk scope tugas yang disetujui.
- Setelah lolos `npm run typecheck && npm run build` dan memperbarui dokumentasi terkait, buat `git commit` spesifik untuk task yang selesai (tanpa `git push`), jalankan skrip validasi read-only `php ../project-knowledge/scripts/validate-knowledge.php`, perbarui `tasks/current-task.md` & `development/changelog.md`, lalu akhiri dengan **Task Completion Report** 11 poin (beserta hash commit).
