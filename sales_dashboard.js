/**
 * PharmAdmin - Sales Representative Dashboard Functionality
 * Decision Support System (Decision Tree Algorithm)
 * PT. Promed Raharjo
 */

let partnersData = [];

/**
 * Route Guard & Authentication Verification
 * Checks PHP session via api/auth.php?action=check_session
 * Halts rendering and redirects to index.html if unauthenticated.
 */
async function checkAuthAndGuard() {
    const overlay = document.getElementById('auth-guard-overlay');
    const checkingBox = document.getElementById('guard-checking-box');
    const deniedBox = document.getElementById('guard-denied-box');

    let isAuthenticated = false;
    let currentUser = null;

    try {
        const response = await fetch('api/auth.php?action=check_session');
        const json = await response.json();

        if (response.ok && json.success && json.data && json.data.logged_in) {
            const role = json.data.user?.role;
            const allowedRoles = ['superadmin', 'salesadmin', 'master_admin', 'sales_admin'];
            if (allowedRoles.includes(role)) {
                isAuthenticated = true;
                currentUser = json.data.user;
            }
        }
    } catch (e) {
        console.warn('Backend session check error:', e);
        // Fallback: check localStorage session if backend is slow/offline
        const localUser = localStorage.getItem('pharmadmin_auth_session');
        if (localUser) {
            try {
                const parsed = JSON.parse(localUser);
                if (parsed.isLoggedIn && ['superadmin', 'salesadmin', 'master_admin', 'sales_admin'].includes(parsed.rawRole)) {
                    isAuthenticated = true;
                    currentUser = parsed;
                }
            } catch (err) {}
        }
    }

    if (!isAuthenticated) {
        // BATALKAN RENDERING & TAMPILKAN INDIKATOR VISUAL
        if (checkingBox) checkingBox.classList.add('hidden');
        if (deniedBox) {
            deniedBox.classList.remove('hidden');
            deniedBox.classList.add('flex');
        }

        // Tampilkan notifikasi toast singkat jika tersedia
        if (typeof showToast === 'function') {
            showToast('Akses ditolak: Modul Visit Priority hanya untuk Admin dan Tenaga Pemasaran.', 'error');
        }

        // Simpan notifikasi di sessionStorage agar index.html dapat memicu modal login
        sessionStorage.setItem('pharmadmin_auth_alert', 'Akses ditolak: Modul Visit Priority hanya untuk Staf Internal / Admin Sales.');

        // Redirect pengguna kembali ke index.html setelah jeda visual singkat
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1800);

        return false; // Hentikan eksekusi dashboard
    }

    // Jika terautentikasi: Sembunyikan overlay dan render halaman
    if (overlay) {
        overlay.classList.add('opacity-0', 'pointer-events-none');
        setTimeout(() => overlay.classList.add('hidden'), 300);
    }

    if (currentUser) {
        updateUserProfileDisplay(currentUser);
    }

    return true; // Lanjutkan rendering
}

/**
 * Update Header and Sidebar User Profile Info
 */
function updateUserProfileDisplay(user) {
    if (!user) return;
    const name = user.nama_lengkap || user.name || user.username || 'Admin Sales';
    const role = user.role_label || (user.role === 'superadmin' ? 'Super Admin / APJ' : 'Sales Representative | Area Surabaya');
    
    document.querySelectorAll('.auth-user-name').forEach(el => el.innerText = name);
    document.querySelectorAll('.auth-user-role').forEach(el => el.innerText = role);
    document.querySelectorAll('.auth-user-initials').forEach(el => {
        const cleanName = name.replace(/apt\.|S\.Farm\.|dr\.|M\.Farm\./gi, '').trim();
        const parts = cleanName.split(/\s+/);
        const initials = parts.slice(0, 2).map(p => p[0]).join('').toUpperCase() || 'SA';
        el.innerText = initials;
    });
}

/**
 * Initialize Sidebar Logout Button
 */
function initSidebarLogout() {
    document.querySelectorAll('.auth-logout-btn').forEach(btn => {
        btn.onclick = async (e) => {
            e.preventDefault();
            try {
                await fetch('api/auth.php?action=logout', { method: 'POST' });
            } catch (err) {
                console.error('Logout error:', err);
            }
            localStorage.removeItem('pharmadmin_auth_session');
            window.location.href = 'index.html';
        };
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    // Jalankan Route Guard terlebih dahulu secara instan
    const isAuthorized = await checkAuthAndGuard();
    if (!isAuthorized) {
        return; // Batalkan rendering seluruh komponen dashboard
    }

    loadPartnersData();
    initSalesSearchAndFilter();
    initGenerateDecisionTree();
    initDownloadReport();
    initWhatsAppButtons();
    initSidebarLogout();
    initLogicModal();
});

/**
 * 1. Mobile Sidebar Toggle Handler
 */
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobile-overlay');

    if (sidebar) sidebar.classList.toggle('-translate-x-full');

    if (overlay && sidebar) {
        if (sidebar.classList.contains('-translate-x-full')) {
            overlay.classList.add('hidden');
        } else {
            overlay.classList.remove('hidden');
        }
    }
}

/**
 * Decision Tree Algorithm Engine (Client-side Fallback & Logic Mirror)
 */
function classifyDecisionTree(frekuensi, payment) {
    if (payment === 'Sering Terlambat') {
        return {
            priority: 'Rendah',
            rule: 'IF Pembayaran = Sering Terlambat THEN Prioritas Rendah'
        };
    } else if (payment === 'Kadang Terlambat') {
        if (frekuensi >= 15) {
            return {
                priority: 'Sedang',
                rule: 'IF Pembayaran = Kadang Terlambat AND Frekuensi >= 15 THEN Prioritas Sedang'
            };
        } else {
            return {
                priority: 'Rendah',
                rule: 'IF Pembayaran = Kadang Terlambat AND Frekuensi < 15 THEN Prioritas Rendah'
            };
        }
    } else { // 'Lancar'
        if (frekuensi >= 18) {
            return {
                priority: 'Tinggi',
                rule: 'IF Pembayaran = Lancar AND Frekuensi >= 18 THEN Prioritas Tinggi'
            };
        } else if (frekuensi >= 10) {
            return {
                priority: 'Sedang',
                rule: 'IF Pembayaran = Lancar AND Frekuensi 10-17 THEN Prioritas Sedang'
            };
        } else {
            return {
                priority: 'Rendah',
                rule: 'IF Pembayaran = Lancar AND Frekuensi < 10 THEN Prioritas Rendah'
            };
        }
    }
}

/**
 * 2. Load 37 Active Partners from PHP API or Fallback
 */
async function loadPartnersData() {
    try {
        const response = await fetch('api/partners.php');
        if (response.status === 403) {
            console.error('Akses API ditolak (403 Forbidden). Mengalihkan...');
            window.location.href = 'index.html';
            return;
        }
        if (response.ok) {
            const json = await response.json();
            if (json.success && json.data && json.data.items && json.data.items.length > 0) {
                partnersData = json.data.items;
                renderPartnersTable(partnersData);
                return;
            }
        }
    } catch (e) {
        console.warn('API Partners offline, fallback to 37 dataset partners local state:', e);
    }

    // Static 37 Partners Fallback Dataset
    partnersData = [
        { id: 1, nama_mitra: 'RS Husada Utama', alamat: 'Jl. Prof. Moestopo No.31', kategori: 'RS', frekuensi_order: 24, riwayat_pembayaran: 'Lancar' },
        { id: 2, nama_mitra: 'Klinik Sehat Sejahtera', alamat: 'Jl. Raya Darmo No.89', kategori: 'Klinik', frekuensi_order: 18, riwayat_pembayaran: 'Lancar' },
        { id: 3, nama_mitra: 'RS Siloam Surabaya', alamat: 'Jl. Raya Gubeng No.70', kategori: 'RS', frekuensi_order: 20, riwayat_pembayaran: 'Lancar' },
        { id: 4, nama_mitra: 'Apotek Kimia Farma 53', alamat: 'Jl. Pemuda No.27-29', kategori: 'Apotek', frekuensi_order: 15, riwayat_pembayaran: 'Kadang Terlambat' },
        { id: 5, nama_mitra: 'Apotek K-24 Darmo', alamat: 'Jl. Raya Darmo No.114', kategori: 'Apotek', frekuensi_order: 12, riwayat_pembayaran: 'Lancar' },
        { id: 6, nama_mitra: 'Klinik Pratama Medika', alamat: 'Jl. Ketintang No.156', kategori: 'Klinik', frekuensi_order: 8, riwayat_pembayaran: 'Lancar' },
        { id: 7, nama_mitra: 'Apotek Guardian CBD', alamat: 'Jl. Basuki Rahmat No.8', kategori: 'Apotek', frekuensi_order: 6, riwayat_pembayaran: 'Sering Terlambat' },
        { id: 8, nama_mitra: 'RS DR Soetomo', alamat: 'Jl. Mayjen Prof. Dr. Moestopo No.6-8', kategori: 'RS', frekuensi_order: 30, riwayat_pembayaran: 'Lancar' },
        { id: 9, nama_mitra: 'RS RKZ Surabaya', alamat: 'Jl. Diponegoro No.51', kategori: 'RS', frekuensi_order: 22, riwayat_pembayaran: 'Lancar' },
        { id: 10, nama_mitra: 'RS Premier Surabaya', alamat: 'Jl. Nginden Intan Barat No.B', kategori: 'RS', frekuensi_order: 19, riwayat_pembayaran: 'Lancar' },
        { id: 11, nama_mitra: 'Klinik Bio Medika', alamat: 'Jl. Raya Manyar No.43', kategori: 'Klinik', frekuensi_order: 16, riwayat_pembayaran: 'Lancar' },
        { id: 12, nama_mitra: 'Klinik Asifa Medika', alamat: 'Jl. Raya Jemursari No.102', kategori: 'Klinik', frekuensi_order: 14, riwayat_pembayaran: 'Kadang Terlambat' },
        { id: 13, nama_mitra: 'Klinik Kimia Farma Gubeng', alamat: 'Jl. Raya Gubeng No.32', kategori: 'Klinik', frekuensi_order: 11, riwayat_pembayaran: 'Lancar' },
        { id: 14, nama_mitra: 'Apotek Century Tunjungan Plaza', alamat: 'Jl. Basuki Rahmat No.8-12', kategori: 'Apotek', frekuensi_order: 17, riwayat_pembayaran: 'Lancar' },
        { id: 15, nama_mitra: 'Apotek Kimia Farma Jemursari', alamat: 'Jl. Raya Jemursari No.180', kategori: 'Apotek', frekuensi_order: 13, riwayat_pembayaran: 'Lancar' },
        { id: 16, nama_mitra: 'RS PHC Surabaya', alamat: 'Jl. Prapat Kurung Selatan No.1', kategori: 'RS', frekuensi_order: 25, riwayat_pembayaran: 'Lancar' },
        { id: 17, nama_mitra: 'RS Royal Surabaya', alamat: 'Jl. Rungkut Industri I No.1', kategori: 'RS', frekuensi_order: 21, riwayat_pembayaran: 'Lancar' },
        { id: 18, nama_mitra: 'Klinik Bintang Medika', alamat: 'Jl. Rungkut Asri No.45', kategori: 'Klinik', frekuensi_order: 9, riwayat_pembayaran: 'Lancar' },
        { id: 19, nama_mitra: 'Klinik Griya Sehat', alamat: 'Jl. Ngagel Jaya Selatan No.88', kategori: 'Klinik', frekuensi_order: 7, riwayat_pembayaran: 'Kadang Terlambat' },
        { id: 20, nama_mitra: 'Apotek Viva Generik Wiyung', alamat: 'Jl. Raya Menganti Wiyung No.21', kategori: 'Apotek', frekuensi_order: 15, riwayat_pembayaran: 'Lancar' },
        { id: 21, nama_mitra: 'Apotek K-24 Mulyosari', alamat: 'Jl. Raya Mulyosari No.78', kategori: 'Apotek', frekuensi_order: 16, riwayat_pembayaran: 'Kadang Terlambat' },
        { id: 22, nama_mitra: 'RS Islam Surabaya', alamat: 'Jl. Achmad Yani No.2-4', kategori: 'RS', frekuensi_order: 26, riwayat_pembayaran: 'Lancar' },
        { id: 23, nama_mitra: 'RS Mitra Keluarga Waru', alamat: 'Jl. Jend. S. Parman No.8', kategori: 'RS', frekuensi_order: 23, riwayat_pembayaran: 'Lancar' },
        { id: 24, nama_mitra: 'Klinik Citra Medika', alamat: 'Jl. Diponegoro No.120', kategori: 'Klinik', frekuensi_order: 10, riwayat_pembayaran: 'Lancar' },
        { id: 25, nama_mitra: 'Apotek Kimia Farma Sidoarjo', alamat: 'Jl. Gajah Mada No.45', kategori: 'Apotek', frekuensi_order: 14, riwayat_pembayaran: 'Lancar' },
        { id: 26, nama_mitra: 'Apotek K-24 Waru', alamat: 'Jl. Raya Waru No.15', kategori: 'Apotek', frekuensi_order: 5, riwayat_pembayaran: 'Sering Terlambat' },
        { id: 27, nama_mitra: 'RS An-Nisa', alamat: 'Jl. Gatot Subroto No.88', kategori: 'RS', frekuensi_order: 18, riwayat_pembayaran: 'Lancar' },
        { id: 28, nama_mitra: 'RS Syarif Hidayatullah', alamat: 'Jl. Ir. H. Juanda No.95', kategori: 'RS', frekuensi_order: 20, riwayat_pembayaran: 'Lancar' },
        { id: 29, nama_mitra: 'Klinik Kimia Farma Ciputat', alamat: 'Jl. Ir. H. Juanda No.42', kategori: 'Klinik', frekuensi_order: 12, riwayat_pembayaran: 'Kadang Terlambat' },
        { id: 30, nama_mitra: 'Klinik Sehat Bersama', alamat: 'Jl. Cirendeu Raya No.15', kategori: 'Klinik', frekuensi_order: 8, riwayat_pembayaran: 'Lancar' },
        { id: 31, nama_mitra: 'Apotek Kimia Farma Bintaro', alamat: 'Jl. Bintaro Utama Sector 3', kategori: 'Apotek', frekuensi_order: 17, riwayat_pembayaran: 'Lancar' },
        { id: 32, nama_mitra: 'Apotek K-24 Pamulang', alamat: 'Jl. Raya Pamulang No.5', kategori: 'Apotek', frekuensi_order: 11, riwayat_pembayaran: 'Kadang Terlambat' },
        { id: 33, nama_mitra: 'RS Sari Asih Ciputat', alamat: 'Jl. Otista Sasak Tinggi No.3', kategori: 'RS', frekuensi_order: 22, riwayat_pembayaran: 'Lancar' },
        { id: 34, nama_mitra: 'RS Hermina Ciputat', alamat: 'Jl. Kertamukti No.2', kategori: 'RS', frekuensi_order: 27, riwayat_pembayaran: 'Lancar' },
        { id: 35, nama_mitra: 'Klinik Medika BSD', alamat: 'Jl. BSD Boulevard Utama No.10', kategori: 'Klinik', frekuensi_order: 15, riwayat_pembayaran: 'Lancar' },
        { id: 36, nama_mitra: 'Apotek Guardian Bintaro Exchange', alamat: 'CBD Bintaro Jaya', kategori: 'Apotek', frekuensi_order: 14, riwayat_pembayaran: 'Sering Terlambat' },
        { id: 37, nama_mitra: 'Apotek Century BSD Plaza', alamat: 'Jl. Pahlawan Seribu BSD', kategori: 'Apotek', frekuensi_order: 4, riwayat_pembayaran: 'Sering Terlambat' }
    ];

    renderPartnersTable(partnersData);
}

/**
 * Map Decision Tree Classification to Professional CRM Recommendation Reason
 */
function getHumanRecommendationReason(prioritas, frekuensi, pembayaran) {
    if (prioritas === 'Tinggi') {
        return 'Order Rutin & Pembayaran Sangat Lancar';
    } else if (prioritas === 'Sedang') {
        return 'Order Berkala / Pembayaran Terkadang Tertunda';
    } else {
        return 'Riwayat Pembayaran Menunggak / Volume Order Minim';
    }
}

/**
 * 3. Render Partners Table with Professional CRM Recommendation Reasons
 */
function renderPartnersTable(data) {
    const tbody = document.getElementById('sales-tbody');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (!data || data.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="px-5 py-12 text-center text-navy-400">
                    <i class="fa-solid fa-folder-open text-3xl mb-2 text-navy-300"></i>
                    <div class="text-sm font-semibold text-navy-700">Tidak ada mitra binaan yang sesuai filter.</div>
                    <div class="text-xs text-navy-400 mt-1">Silakan sesuaikan kriteria pencarian atau klik Reset Filter.</div>
                </td>
            </tr>
        `;
        return;
    }

    data.forEach((p, idx) => {
        const dt = classifyDecisionTree(p.frekuensi_order, p.riwayat_pembayaran);
        const prioritas = p.prioritas || dt.priority;
        const rule = p.keputusan_rule || dt.rule;
        const reasonSummary = getHumanRecommendationReason(prioritas, p.frekuensi_order, p.riwayat_pembayaran);

        let catBadge = `<span class="bg-indigo-100 text-indigo-700 rounded-md text-[11px] font-semibold px-2 py-0.5 inline-block">RS</span>`;
        if (p.kategori === 'Klinik') {
            catBadge = `<span class="bg-sky-100 text-sky-700 rounded-md text-[11px] font-semibold px-2 py-0.5 inline-block">Klinik</span>`;
        } else if (p.kategori === 'Apotek') {
            catBadge = `<span class="bg-violet-100 text-violet-700 rounded-md text-[11px] font-semibold px-2 py-0.5 inline-block">Apotek</span>`;
        }

        let payBadge = `<div class="flex items-center gap-2 text-emerald-600 font-medium"><i class="fa-solid fa-circle-check text-emerald-500"></i> Lancar</div>`;
        if (p.riwayat_pembayaran === 'Kadang Terlambat') {
            payBadge = `<div class="flex items-center gap-2 text-amber-600 font-medium"><i class="fa-solid fa-triangle-exclamation text-amber-500"></i> Kadang Terlambat</div>`;
        } else if (p.riwayat_pembayaran === 'Sering Terlambat') {
            payBadge = `<div class="flex items-center gap-2 text-red-600 font-medium"><i class="fa-solid fa-circle-xmark text-red-500"></i> Sering Terlambat</div>`;
        }

        let prioBadge = `<span class="inline-flex items-center gap-1.5 bg-red-100 text-red-700 border border-red-200 rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap"><span class="h-1.5 w-1.5 rounded-full bg-red-500"></span> Prioritas Tinggi</span>`;
        if (prioritas === 'Sedang') {
            prioBadge = `<span class="inline-flex items-center gap-1.5 bg-amber-100 text-amber-700 border border-amber-200 rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap"><span class="h-1.5 w-1.5 rounded-full bg-amber-500"></span> Prioritas Sedang</span>`;
        } else if (prioritas === 'Rendah') {
            prioBadge = `<span class="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap"><span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Prioritas Rendah</span>`;
        }

        // Clean rule escaping
        const escapedRule = rule.replace(/"/g, '&quot;');
        const escapedMitra = p.nama_mitra.replace(/"/g, '&quot;');
        const escapedSummary = reasonSummary.replace(/"/g, '&quot;');

        const tr = document.createElement('tr');
        tr.className = 'border-b border-navy-100 hover:bg-primary-50/40 transition-colors bg-white';
        tr.innerHTML = `
            <td class="px-5 py-4 text-center text-navy-400 font-medium">${idx + 1}</td>
            <td class="px-5 py-4">
                <div class="font-bold text-navy-900 mb-0.5">${p.nama_mitra}</div>
                <div class="text-[11px] text-navy-400"><i class="fa-solid fa-location-dot mr-1"></i> ${p.alamat}</div>
            </td>
            <td class="px-5 py-4">${catBadge}</td>
            <td class="px-5 py-4">
                <span class="font-medium">${p.frekuensi_order}x <span class="text-xs text-navy-400 font-normal">/tahun</span></span>
            </td>
            <td class="px-5 py-4">${payBadge}</td>
            <td class="px-5 py-4">
                <div class="flex items-center justify-between gap-3 max-w-sm">
                    <span class="text-xs font-semibold text-navy-800 leading-snug">
                        ${reasonSummary}
                    </span>
                    <button type="button" 
                        class="btn-show-logic inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-navy-100 hover:bg-primary-50 text-navy-700 hover:text-primary-700 border border-navy-200 hover:border-primary-300 transition-all shrink-0 cursor-pointer shadow-2xs" 
                        title="Aturan Decision Tree: ${escapedRule}"
                        data-rule="${escapedRule}"
                        data-mitra="${escapedMitra}"
                        data-summary="${escapedSummary}">
                        <i class="fa-solid fa-code text-[9px] text-primary-600"></i> Info Logika
                    </button>
                </div>
            </td>
            <td class="px-5 py-4 text-center">${prioBadge}</td>
            <td class="px-5 py-4 text-right">
                <button class="btn-wa-contact inline-flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shadow-sm shadow-emerald-500/20">
                    <i class="fa-brands fa-whatsapp text-[14px]"></i> Hubungi
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

/**
 * 4. Search & Filter Table Logic
 */
function initSalesSearchAndFilter() {
    const searchInput = document.getElementById('sales-search-input');
    const categorySelect = document.getElementById('filter-category');
    const prioritySelect = document.getElementById('filter-priority');
    const resetBtn = document.getElementById('btn-reset-filter');

    function applySalesFilters() {
        const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
        const cat = categorySelect ? categorySelect.value : 'all';
        const prio = prioritySelect ? prioritySelect.value : 'all';

        const filtered = partnersData.filter(p => {
            const matchesQuery = !query || p.nama_mitra.toLowerCase().includes(query) || p.alamat.toLowerCase().includes(query);
            const matchesCat = (cat === 'all') || p.kategori === cat;
            
            const dt = classifyDecisionTree(p.frekuensi_order, p.riwayat_pembayaran);
            const matchesPrio = (prio === 'all') || dt.priority === prio;

            return matchesQuery && matchesCat && matchesPrio;
        });

        renderPartnersTable(filtered);
    }

    if (searchInput) searchInput.addEventListener('input', applySalesFilters);
    if (categorySelect) categorySelect.addEventListener('change', applySalesFilters);
    if (prioritySelect) prioritySelect.addEventListener('change', applySalesFilters);
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            if (categorySelect) categorySelect.value = 'all';
            if (prioritySelect) prioritySelect.value = 'all';
            renderPartnersTable(partnersData);
            showToast('Filter pencarian direset', 'info');
        });
    }
}

/**
 * 5. Kalkulasi Rekomendasi Prioritas Kunjungan (Backend Decision Tree)
 */
function initGenerateDecisionTree() {
    const btn = document.getElementById('btn-generate-dt') || document.getElementById('btn-generate-saw');
    if (!btn) return;

    btn.addEventListener('click', async () => {
        const originalHtml = btn.innerHTML;
        btn.innerHTML = `<i class="fa-solid fa-spinner animate-spin mr-1.5"></i> Mengkalkulasi Rekomendasi...`;
        btn.disabled = true;

        try {
            const response = await fetch('api/partners.php', { method: 'POST' });
            if (response.ok) {
                const json = await response.json();
                showToast(`Kalkulasi Rekomendasi Selesai! (${json.data.recalculated_total} Mitra)`, 'success');
                loadPartnersData();
                btn.innerHTML = originalHtml;
                btn.disabled = false;
                return;
            }
        } catch (e) {
            console.warn('API Decision Tree POST offline, executing client-side tree calculation:', e);
        }

        setTimeout(() => {
            renderPartnersTable(partnersData);
            btn.innerHTML = originalHtml;
            btn.disabled = false;
            showToast('Rekomendasi Prioritas Kunjungan Berhasil Diperbarui!', 'success');
        }, 800);
    });
}

/**
 * 6. Download CSV Report (Format Enterprise B2B CRM)
 */
function initDownloadReport() {
    const btn = document.getElementById('btn-download-report');
    if (!btn) return;

    btn.addEventListener('click', () => {
        let csv = 'No,Nama Mitra,Alamat,Kategori,Frekuensi Order,Riwayat Pembayaran,Dasar Rekomendasi,Logika Algoritma (IF-THEN),Prioritas Kunjungan\n';
        
        partnersData.forEach((p, idx) => {
            const dt = classifyDecisionTree(p.frekuensi_order, p.riwayat_pembayaran);
            const prio = p.prioritas || dt.priority;
            const rule = p.keputusan_rule || dt.rule;
            const summary = getHumanRecommendationReason(prio, p.frekuensi_order, p.riwayat_pembayaran);

            csv += `"${idx + 1}","${p.nama_mitra}","${p.alamat}","${p.kategori}","${p.frekuensi_order}","${p.riwayat_pembayaran}","${summary}","${rule}","${prio}"\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Report_Prioritas_Kunjungan_Mitra_37Mitra.csv`;
        link.click();

        showToast('Laporan Rekomendasi Kunjungan Berhasil Diunduh (CSV)', 'success');
    });
}

/**
 * Interactive Logic Info Modal (Decision Tree Inspector)
 */
function initLogicModal() {
    const modal = document.getElementById('modal-dt-logic');
    if (!modal) return;

    document.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-show-logic');
        if (btn) {
            const mitra = btn.getAttribute('data-mitra') || 'Mitra';
            const rule = btn.getAttribute('data-rule') || '-';
            const summary = btn.getAttribute('data-summary') || '-';

            const mitraEl = document.getElementById('modal-logic-mitra');
            const ruleEl = document.getElementById('modal-logic-rule');
            const summaryEl = document.getElementById('modal-logic-summary');

            if (mitraEl) mitraEl.innerText = mitra;
            if (ruleEl) ruleEl.innerText = rule;
            if (summaryEl) summaryEl.innerText = summary;

            modal.classList.remove('hidden');
        }
    });

    const closeBtns = document.querySelectorAll('#btn-close-logic-modal, #btn-close-logic-modal-footer');
    closeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            modal.classList.add('hidden');
        });
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });
}

/**
 * 7. WhatsApp Direct Contact Buttons
 */
function initWhatsAppButtons() {
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-wa-contact');
        if (!btn) return;

        const row = btn.closest('tr');
        if (!row) return;

        const name = row.querySelector('td:nth-child(2) .font-bold') ? row.querySelector('td:nth-child(2) .font-bold').innerText.trim() : 'Mitra';
        const text = `Halo Management ${name},\n\nSaya Ahmad Rifaldi (Sales Representative PT. Promed Raharjo).\nIngin mengonfirmasi jadwal kunjungan rutin & penawaran formularium obat terbaru kami.\nApakah ada waktu luang minggu ini?\n\nTerima kasih.`;
        const waUrl = `https://wa.me/6285710226664?text=${encodeURIComponent(text)}`;
        window.open(waUrl, '_blank');
    });
}

/**
 * Toast Notification Utility
 */
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-emerald-600' : type === 'error' ? 'bg-red-600' : 'bg-navy-900';
    const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-xmark' : 'fa-circle-info';

    toast.className = `${bgColor} text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 transition-all transform translate-y-4 opacity-0`;
    toast.innerHTML = `<i class="fa-solid ${icon} text-sm"></i> <span>${message}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('translate-y-4', 'opacity-0');
    }, 10);

    setTimeout(() => {
        toast.classList.add('translate-y-4', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}
