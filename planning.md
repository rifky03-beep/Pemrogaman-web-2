# Perencanaan Sistem: E-Catalogue Obat B2B & SPK (PT. Promed Raharjo)

## 1. Informasi Proyek
- **Stack Teknologi:** PHP (Native/Framework), MySQL, HTML, CSS, JavaScript.
- **Tools:** XAMPP (Apache & MySQL), VS Code, Web Browser.
- **Tujuan Utama:** Mendigitalisasi brosur obat fisik, menangani *typo* pencarian (Levenshtein), dan merekomendasikan target kunjungan *sales* (Decision Tree).

## 2. Hak Akses (Aktor Sistem)
Sistem ini akan memiliki 3 jenis peran pengguna:
1. **Pelanggan (Mitra):** 37 Rumah Sakit, Klinik, dan Apotek yang mengakses katalog untuk mencari dan memesan obat.
2. **Sales (Tenaga Pemasaran):** 120 tenaga pemasaran yang melihat rekomendasi kunjungan dan menerima pesanan via WhatsApp. Pengujian (*testing*) dibatasi pada 10 orang *sales*.
3. **Admin:** Pengelola data master (obat, mitra, dan riwayat transaksi).

---

## 3. Rincian Fitur & Modul

### A. Modul Pelanggan (Halaman Depan / E-Catalogue)
- [ ] **Katalog Produk:** Menampilkan daftar 83 item obat beserta informasinya (Nama Produk, Komposisi, Kelas Terapi, Kemasan, Harga HNA).
- [ ] **Smart Search Bar (Levenshtein Distance):** 
  - Fitur pencarian nama produk dan komposisi obat.
  - Menampilkan saran kata terdekat (*"Maksud Anda: ANOXI PLUS FC KAPLET?"*) jika *query* tidak ditemukan persis di *database*.
- [ ] **Keranjang Belanja (Cart):** Menyimpan sementara obat yang akan dipesan beserta jumlah kuantitasnya (dalam satuan Box/Karton).
- [ ] **Checkout via WhatsApp:** 
  - Form ringkasan pesanan.
  - *Generate* URL Scheme WhatsApp otomatis (misal: `https://wa.me/628xxx?text=Halo...`) yang diarahkan ke nomor *sales* terkait.

### B. Modul Sales (Dashboard SPK Prioritas Kunjungan)
- [ ] **Login Sales:** Autentikasi untuk masuk ke halaman *dashboard*.
- [ ] **Dashboard Statistik:** Menampilkan ringkasan jumlah mitra dan total target kunjungan.
- [ ] **Tabel Klasifikasi Kunjungan (Decision Tree):**
  - Menampilkan daftar 37 mitra beserta status prioritasnya (Tinggi / Sedang / Rendah).
  - Terdapat tombol aksi untuk langsung menghubungi mitra terkait (WhatsApp).

### C. Modul Admin (Data Master)
- [ ] **Kelola Data Obat (CRUD):** Tambah, Edit, Hapus, dan Lihat 83 daftar obat berdasarkan data *Pricelist Ethical Update Agustus 2026*.
- [ ] **Kelola Data Mitra (CRUD):** Tambah, Edit, Hapus data 37 mitra aktif (RS/Klinik/Apotek).
- [ ] **Kelola Data Histori Transaksi:** Form *input* data riwayat pesanan mitra (parameter: frekuensi belanja bulanan, status kelancaran pembayaran) sebagai *training data* untuk algoritma.

---

## 4. Implementasi Algoritma

### 1. Levenshtein Distance (Pencarian Obat)
- **Input:** Teks yang diketik pengguna di kolom *search*.
- **Proses:** Menghitung jumlah operasi (sisip, hapus, ganti) antara teks input dengan data kolom `nama_produk` dan `komposisi` di *database*.
- **Output:** Menampilkan produk dengan jarak Levenshtein terkecil (paling mirip) jika pencarian string presisi (`LIKE`) gagal.

### 2. Decision Tree (Rekomendasi Kunjungan)
- **Input:** Atribut riwayat dari tabel transaksi (Frekuensi Belanja, Status Pembayaran).
- **Proses:** Algoritma membaca data *training*, menghitung *Entropy* dan *Information Gain* untuk menghasilkan aturan keputusan (atau dikonversi menjadi *rule based* `IF-THEN` di PHP).
- **Output:** Label kategori "Prioritas Tinggi", "Prioritas Sedang", atau "Prioritas Rendah" pada tiap baris mitra di *dashboard sales*.

---

## 5. Rencana Struktur Database (db_promed)
1. **`tb_obat`**: 
   - `id_obat` (INT, Primary Key)
   - `nama_produk` (VARCHAR)
   - `komposisi` (TEXT)
   - `kelas_terapi` (VARCHAR, misal: VITAMIN & MINERAL, SISTEM SYARAF PUSAT, dll)
   - `kemasan` (VARCHAR, misal: Box, Strip)
   - `harga_hna` (FLOAT/INT)
   - `gambar_produk` (VARCHAR)
2. **`tb_mitra`**: `id_mitra`, `nama_mitra`, `kategori` (RS/Klinik/Apotek), `alamat`, `no_wa`.
3. **`tb_sales`**: `id_sales`, `nama_sales`, `no_wa`, `username`, `password`.
4. **`tb_riwayat_transaksi`**: `id_riwayat`, `id_mitra`, `frekuensi_pesanan`, `status_pembayaran`.

---

## 6. Checklist Tahapan Development
- [ ] 1. Membuat struktur *database* `db_promed` dan tabel-tabelnya di phpMyAdmin.
- [ ] 2. Melakukan import/input 83 data obat dari file *Pricelist Ethical* ke tabel `tb_obat`.
- [ ] 3. Menyambungkan desain HTML dari *Stitch Design* ke PHP (`koneksi.php`).
- [ ] 4. Mengaktifkan fitur CRUD pada modul Admin.
- [ ] 5. Membangun logika algoritma *Levenshtein Distance* pada fitur pencarian pelanggan.
- [ ] 6. Membangun fitur keranjang dan integrasi *link* WhatsApp.
- [ ] 7. Membangun perhitungan *Decision Tree* pada *dashboard sales*.
- [ ] 8. Pengujian (*Testing & Debugging*) dengan 10 *sales*.