# Perencanaan Sistem Berdasarkan Peran (Role-Based Planning)
**Sistem E-Catalogue & SPK PT. Promed Raharjo**

Sistem ini dirancang dengan memisahkan hak akses dan antarmuka untuk 3 (tiga) aktor utama: **Pelanggan (Mitra)**, **Sales**, dan **Admin**.

---

## 1. ROLE: PELANGGAN (MITRA)
**Deskripsi:** Perwakilan dari 37 Apotek, Klinik, atau Rumah Sakit yang ingin mencari informasi produk dan melakukan pemesanan. Role ini tidak memerlukan *login* (bersifat publik/katalog terbuka).

### 📍 Alur Penggunaan (User Flow)
1. Pelanggan membuka tautan web E-Catalogue.
2. Pelanggan melihat daftar 83 item obat yang tersedia.
3. Pelanggan menggunakan **Kolom Pencarian (Search Bar)** untuk mencari nama obat atau komposisi.
   - *Sistem menjalankan algoritma **Levenshtein Distance**.*
   - *Jika ada typo, sistem menampilkan saran: "Apakah maksud Anda: [Nama Obat Terdekat]?"*
4. Pelanggan memasukkan obat ke dalam Keranjang Belanja (*Cart*).
5. Pelanggan menekan tombol *Checkout / Pesan*.
6. Sistem mengarahkan pelanggan ke aplikasi WhatsApp dengan format pesan rincian pesanan yang sudah dibuat otomatis.

### 💻 File Desain Terkait
- `katalog.php` (Dari folder *Stitch Design*: `daftar_obat...`)

---

## 2. ROLE: TENAGA PEMASARAN (SALES)
**Deskripsi:** 120 karyawan lapangan PT. Promed Raharjo yang membutuhkan panduan prioritas kunjungan ke mitra berdasarkan data analitik, serta pihak yang menerima pesanan WhatsApp dari pelanggan. Role ini mewajibkan *login*.

### 📍 Alur Penggunaan (User Flow)
1. Sales membuka halaman *login* khusus karyawan.
2. Sales memasukkan *Username* dan *Password*.
3. Sistem mengarahkan Sales ke **Dashboard SPK (Sistem Penunjang Keputusan)**.
4. Sales melihat tabel daftar 37 Mitra Apotek/Klinik/RS.
   - *Sistem telah memproses data riwayat transaksi menggunakan algoritma **Decision Tree**.*
   - *Pada tabel, muncul kolom "Label Prioritas" dengan *badge* warna: **Tinggi (Merah), Sedang (Kuning), Rendah (Hijau)**.*
5. Sales menekan tombol "Hubungi Mitra" pada baris mitra dengan prioritas Tinggi untuk merencanakan kunjungan atau penawaran.

### 💻 File Desain Terkait
- `login_sales.php` (Perlu dibuat)
- `dashboard_spk.php` (Dari folder *Stitch Design*: `dashboard_admin...`)

---

## 3. ROLE: ADMINISTRATOR (ADMIN MASTER)
**Deskripsi:** Pihak IT atau manajemen pusat PT. Promed Raharjo yang bertugas menjaga validitas pangkalan data (*database*). Role ini mewajibkan *login* sebagai Super Admin.

### 📍 Alur Penggunaan (User Flow)
1. Admin *login* ke portal *Back-Office*.
2. **Kelola Data Obat (CRUD):**
   - Admin melihat, menambah, mengubah harga/gambar, atau menghapus 83 data master obat.
3. **Kelola Data Mitra (CRUD):**
   - Admin mendaftarkan mitra baru, atau memperbarui kontak dari 37 mitra yang ada.
4. **Kelola Data Sales (CRUD):**
   - Admin membuatkan akun (username/password) untuk 120 tenaga *sales*.
5. **Kelola Data Riwayat Transaksi (Training Data):**
   - Admin meng-*input* data riwayat pembelanjaan tiap mitra (Parameter: Frekuensi Beli & Kelancaran Bayar). Data inilah yang akan menjadi "bahan bakar" bagi algoritma Decision Tree di halaman Sales.

### 💻 File Desain Terkait
- `login_admin.php` (Perlu dibuat)
- `data_obat.php` (Dari folder *Stitch Design*: `data_master_obat...`)
- `data_mitra.php` (Perlu dibuat, bisa *copy* struktur dari antarmuka data obat)
- `data_sales.php` (Perlu dibuat, bisa *copy* struktur dari antarmuka data obat)