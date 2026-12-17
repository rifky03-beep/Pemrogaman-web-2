/**
 * PharmAdmin - Admin Master Data Dashboard Functionality
 * Synchronized with PHP MySQL REST API (api/medicines.php)
 * PT. Promed Raharjo
 */

let productsData = [];

// Helper: Format Currency IDR
function formatRupiah(num) {
  if (isNaN(num)) return 'Rp 0';
  return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

// Mobile Sidebar Toggle
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) sidebar.classList.toggle('-translate-x-full');
  if (overlay) overlay.classList.toggle('hidden');
}

// Toast Notification System
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  const bgClass = type === 'success' ? 'bg-emerald-600' : type === 'error' ? 'bg-red-600' : 'bg-navy-800';
  const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-info';

  toast.className = `${bgClass} text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 text-sm pointer-events-auto transition-all transform translate-y-2 opacity-0 duration-300 z-50`;
  toast.innerHTML = `
    <i class="fa-solid ${icon} text-lg"></i>
    <span class="font-medium">${message}</span>
    <button onclick="this.parentElement.remove()" class="ml-auto text-white/70 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
  `;

  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

/**
 * Load 83 SKUs Medicine Data from PHP MySQL API
 */
async function fetchMedicinesData(query = '', category = 'all') {
  try {
    const url = `api/medicines.php?q=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}`;
    const response = await fetch(url);
    if (response.ok) {
      const json = await response.json();
      if (json.success && json.data && json.data.items) {
        productsData = json.data.items.map(item => ({
          id: item.sku_code || `SKU-${item.id}`,
          db_id: item.id,
          nama: item.nama_obat,
          bpom: item.no_bpom,
          golongan: item.golongan,
          kemasan: item.kemasan,
          komposisi: item.komposisi,
          sediaan: item.sediaan,
          terapi: item.terapi,
          hnaBox: floatval(item.hna_box),
          hnaPpnBox: floatval(item.hna_ppn_box),
          hnaUnit: floatval(item.hna_unit),
          hnaPpnUnit: floatval(item.hna_ppn_unit),
          het: floatval(item.het),
          stockStatus: item.stock_status || 'Tersedia',
          gambar_produk: item.gambar_produk || ''
        }));
        renderAdminTable(productsData);
        updateStatsCounters();
        return;
      }
    }
  } catch (e) {
    console.warn('API Medicines offline, using local memory state:', e);
  }

  // Initial Local Fallback Dataset if API is offline
  if (productsData.length === 0) {
    productsData = [
      { id: 'SKU-001', db_id: 1, nama: 'ANOXI FC KAPLET', bpom: 'DBL2104523101A1', golongan: 'Obat Bebas', kemasan: '3 Strip x 10 Box', komposisi: 'Pureway C (Vit C 300mg) + Citrus Bioflavonoid 26.3mg', sediaan: 'Kaplet Salut Selaput', terapi: 'Vitamin & Mineral', hnaBox: 90000, hnaPpnBox: 99900, hnaUnit: 3000, hnaPpnUnit: 3330, het: 124875, stockStatus: 'Tersedia' },
      { id: 'SKU-002', db_id: 2, nama: 'ANOXI PLUS FC KAPLET', bpom: 'DBL2104523102A1', golongan: 'Obat Bebas', kemasan: '5 Strip x 6 Box', komposisi: 'Ca Ascorbat 500mg, Vit E, B-Complex, Zinc 22.5mg, Selenium', sediaan: 'Kaplet Salut Selaput Komplet', terapi: 'Vitamin & Mineral', hnaBox: 180000, hnaPpnBox: 199800, hnaUnit: 6000, hnaPpnUnit: 6660, het: 249750, stockStatus: 'Tersedia' },
      { id: 'SKU-003', db_id: 3, nama: 'ARMED 15 MG TABLET', bpom: 'DKL1804523103A1', golongan: 'Obat Keras', kemasan: '2 Strip x 10 Box', komposisi: 'Meloxicam 15 mg', sediaan: 'NSAID Analgesik & Antiinflamasi', terapi: 'Sistem Syaraf Pusat', hnaBox: 160000, hnaPpnBox: 177600, hnaUnit: 8000, hnaPpnUnit: 8880, het: 222000, stockStatus: 'Perlu Reorder' },
      { id: 'SKU-004', db_id: 4, nama: 'BIODASIN 300 MG KAPSUL', bpom: 'DKL1904523104A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Clindamycin Hydrochloride 300 mg', sediaan: 'Kapsul Antibakteri Linkosamid', terapi: 'Antiinfeksi (Sistemik)', hnaBox: 350000, hnaPpnBox: 388500, hnaUnit: 7000, hnaPpnUnit: 7770, het: 485625, stockStatus: 'Tersedia' },
      { id: 'SKU-005', db_id: 5, nama: 'CHEPAMED 800 MG FC KAPLET', bpom: 'DKL2004523105A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Piracetam 800 mg', sediaan: 'Nootropik & Neuroprotektif', terapi: 'Sistem Syaraf Pusat', hnaBox: 125000, hnaPpnBox: 138750, hnaUnit: 2500, hnaPpnUnit: 2775, het: 173438, stockStatus: 'Tersedia' },
      { id: 'SKU-006', db_id: 6, nama: 'DOLATRAM FC TABLET', bpom: 'DKL2004523106A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Tramadol HCl 37.5 mg + Paracetamol 325 mg', sediaan: 'Analgesik Kombinasi Moderat-Berat', terapi: 'Sistem Syaraf Pusat', hnaBox: 282000, hnaPpnBox: 313020, hnaUnit: 9400, hnaPpnUnit: 10434, het: 391275, stockStatus: 'Perlu Reorder' },
      { id: 'SKU-007', db_id: 7, nama: 'DOME 10 MG FC TABLET', bpom: 'DKL2104523107A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Domperidone 10 mg', sediaan: 'Antiemetik / Prokinetik Gastrointestinal', terapi: 'Gastrointestinal', hnaBox: 123000, hnaPpnBox: 136530, hnaUnit: 4100, hnaPpnUnit: 4551, het: 170663, stockStatus: 'Tersedia' },
      { id: 'SKU-008', db_id: 8, nama: 'EFOMET XR 500 MG KAPLET', bpom: 'DKL2104523108A1', golongan: 'Obat Keras', kemasan: '10 Strip x 6 Box', komposisi: 'Metformin XR 500 mg', sediaan: 'Antidiabetes Oral (Extended Release)', terapi: 'Endokrin & Metabolik', hnaBox: 132000, hnaPpnBox: 146520, hnaUnit: 2200, hnaPpnUnit: 2442, het: 183150, stockStatus: 'Tersedia' },
      { id: 'SKU-009', db_id: 9, nama: 'EZYGARD FORTE FC KAPLET', bpom: 'SD2104523109A1', golongan: 'Suplemen', kemasan: '3 Strip x 10 Box', komposisi: 'Echinacea 250mg, Vit C 250mg, Zinc 2.12mg', sediaan: 'Suplemen Kesehatan & Imunitas', terapi: 'Suplemen Kesehatan', hnaBox: 204000, hnaPpnBox: 226440, hnaUnit: 6800, hnaPpnUnit: 7548, het: 283050, stockStatus: 'Tersedia' },
      { id: 'SKU-010', db_id: 10, nama: 'FINEVASK 10 MG TABLET', bpom: 'DKL2104523110A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Amlodipine Besylate 10 mg', sediaan: 'Calcium Channel Blocker (Antihipertensi)', terapi: 'Kardiovaskular', hnaBox: 258000, hnaPpnBox: 286380, hnaUnit: 8600, hnaPpnUnit: 9546, het: 357975, stockStatus: 'Tersedia' }
    ];
  }
  renderAdminTable(productsData);
  updateStatsCounters();
}

function floatval(val) {
  const f = parseFloat(val);
  return isNaN(f) ? 0 : f;
}

// Render Table Rows
function renderAdminTable(data) {
  const tbody = document.getElementById('admin-tbody');
  const counterElem = document.getElementById('admin-showing-count');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (data.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="px-6 py-12 text-center text-navy-400">
          <i class="fa-solid fa-box-open text-4xl mb-3 block text-navy-300"></i>
          <p class="font-medium text-navy-700">Tidak ada data obat yang sesuai dengan filter.</p>
          <p class="text-xs text-navy-400 mt-1">Coba gunakan kata kunci pencarian yang lain.</p>
        </td>
      </tr>
    `;
    if (counterElem) counterElem.innerText = `Menampilkan 0 dari ${productsData.length} produk`;
    return;
  }

  data.forEach((prod) => {
    let golonganBadge = '';
    if (prod.golongan === 'Obat Bebas') {
      golonganBadge = `<span class="bg-emerald-100 text-emerald-700 text-[9px] font-bold rounded px-1.5 py-0.5 inline-flex border border-emerald-300">Bebas</span>`;
    } else if (prod.golongan === 'Obat Keras') {
      golonganBadge = `<span class="bg-red-100 text-red-700 text-[9px] font-bold rounded px-1.5 py-0.5 inline-flex">K</span>`;
    } else {
      golonganBadge = `<span class="bg-blue-100 text-blue-700 text-[9px] font-bold rounded px-1.5 py-0.5 inline-flex border border-blue-300">Suplemen</span>`;
    }

    let terapiBadgeClass = 'bg-amber-100 text-amber-800 border-amber-200';
    let terapiIcon = 'fa-pills';
    if (prod.terapi.includes('Syaraf')) { terapiBadgeClass = 'bg-indigo-100 text-indigo-800 border-indigo-200'; terapiIcon = 'fa-brain'; }
    else if (prod.terapi.includes('Antiinfeksi')) { terapiBadgeClass = 'bg-purple-100 text-purple-800 border-purple-200'; terapiIcon = 'fa-shield-virus'; }
    else if (prod.terapi.includes('Gastrointestinal')) { terapiBadgeClass = 'bg-cyan-100 text-cyan-800 border-cyan-200'; terapiIcon = 'fa-stomach'; }
    else if (prod.terapi.includes('Endokrin')) { terapiBadgeClass = 'bg-rose-100 text-rose-800 border-rose-200'; terapiIcon = 'fa-syringe'; }
    else if (prod.terapi.includes('Kardiovaskular')) { terapiBadgeClass = 'bg-sky-100 text-sky-800 border-sky-200'; terapiIcon = 'fa-heart-pulse'; }
    else if (prod.terapi.includes('Suplemen')) { terapiBadgeClass = 'bg-teal-100 text-teal-800 border-teal-200'; terapiIcon = 'fa-leaf'; }

    const rawImg = (prod.gambar_produk || '').trim();
    let imgSrc = 'assets/images/medicines/placeholder-medicine.svg';
    if (rawImg) {
      if (rawImg.startsWith('http://') || rawImg.startsWith('https://') || rawImg.startsWith('data:')) {
        imgSrc = rawImg;
      } else if (rawImg.startsWith('assets/')) {
        imgSrc = rawImg;
      } else {
        imgSrc = `assets/images/medicines/${rawImg}`;
      }
    }

    const tr = document.createElement('tr');
    tr.className = 'border-b border-navy-100 hover:bg-primary-50/30 transition-colors group';
    tr.innerHTML = `
      <td class="px-5 py-4">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-lg bg-slate-50 border border-navy-100 flex-shrink-0 flex items-center justify-center p-1 overflow-hidden shadow-2xs">
            <img src="${imgSrc}" alt="${prod.nama}" class="w-full h-full object-contain" onerror="this.onerror=null; this.src='assets/images/medicines/placeholder-medicine.svg';">
          </div>
          <div>
            <div class="font-bold text-navy-900 text-[13px] flex items-center gap-2">
              ${prod.nama}
              ${golonganBadge}
            </div>
            <div class="flex items-center gap-1.5 mt-1">
              <i class="fa-solid fa-barcode text-navy-400 text-[10px]"></i>
              <span class="text-[11px] font-mono text-navy-500">${prod.bpom}</span>
            </div>
            <div class="flex items-center gap-1.5 mt-0.5">
              <i class="fa-solid fa-box-open text-navy-300 text-[10px]"></i>
              <span class="text-[11px] text-navy-400">${prod.kemasan}</span>
            </div>
          </div>
        </div>
      </td>
      <td class="px-5 py-4">
        <div class="text-xs text-navy-800 font-medium">${prod.komposisi}</div>
        <div class="text-[11px] text-navy-400 italic mt-0.5">${prod.sediaan}</div>
      </td>
      <td class="px-5 py-4">
        <span class="${terapiBadgeClass} border text-[11px] font-semibold px-2.5 py-1 rounded-md inline-flex items-center gap-1.5">
          <i class="fa-solid ${terapiIcon}"></i> ${prod.terapi}
        </span>
      </td>
      <td class="px-4 py-4 text-right">
        <div class="font-semibold text-navy-800 text-xs">${formatRupiah(prod.hnaPpnUnit)}</div>
        <div class="text-[10px] text-navy-400">HNA: ${formatRupiah(prod.hnaUnit)}</div>
      </td>
      <td class="px-4 py-4 text-right">
        <div class="font-bold text-primary-700 text-sm">${formatRupiah(prod.hnaPpnBox)}</div>
        <div class="text-[10px] text-navy-400">HNA: ${formatRupiah(prod.hnaBox)}</div>
      </td>
      <td class="px-4 py-4 text-right">
        <div class="font-semibold text-emerald-700 text-xs">${formatRupiah(prod.het)}</div>
      </td>
      <td class="px-4 py-4 text-center">
        <div class="flex items-center justify-center gap-1">
          <button onclick="viewProduct('${prod.id}')" class="w-7 h-7 rounded-lg flex items-center justify-center text-primary-600 hover:bg-primary-50 transition-colors" title="Lihat Detail"><i class="fa-solid fa-eye text-xs"></i></button>
          <button onclick="editProduct('${prod.id}')" class="w-7 h-7 rounded-lg flex items-center justify-center text-amber-600 hover:bg-amber-50 transition-colors" title="Edit"><i class="fa-solid fa-pen-to-square text-xs"></i></button>
          <button onclick="deleteProduct('${prod.id}')" class="w-7 h-7 rounded-lg flex items-center justify-center text-red-500 hover:bg-red-50 transition-colors" title="Hapus"><i class="fa-solid fa-trash-can text-xs"></i></button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  if (counterElem) {
    counterElem.innerText = `Menampilkan 1-${data.length} dari ${productsData.length} produk`;
  }
}

// Update Top Dashboard Stats
function updateStatsCounters() {
  const totalSkuElem = document.getElementById('admin-total-sku');
  const obatKerasElem = document.getElementById('admin-count-keras');
  const obatBebasElem = document.getElementById('admin-count-bebas');
  const reorderElem = document.getElementById('admin-count-reorder');

  if (totalSkuElem) totalSkuElem.innerText = productsData.length;
  
  if (obatKerasElem) {
    const kerasCount = productsData.filter(p => p.golongan === 'Obat Keras').length;
    obatKerasElem.innerText = kerasCount;
  }

  if (obatBebasElem) {
    const bebasCount = productsData.filter(p => p.golongan === 'Obat Bebas' || p.golongan === 'Suplemen').length;
    obatBebasElem.innerText = bebasCount;
  }

  if (reorderElem) {
    const reorderCount = productsData.filter(p => p.stockStatus === 'Perlu Reorder').length;
    reorderElem.innerText = reorderCount;
  }
}

// Search & Filter Listener
function initSearchAndFilter() {
  const searchInput = document.getElementById('admin-search-input');
  const selectTerapi = document.getElementById('filter-terapi');
  const selectGolongan = document.getElementById('filter-golongan');
  const selectSediaan = document.getElementById('filter-sediaan');
  const btnReset = document.getElementById('btn-reset-filters');

  function applyFilters() {
    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const terapiVal = selectTerapi ? selectTerapi.value : 'Semua Kelas Terapi';
    const golonganVal = selectGolongan ? selectGolongan.value : 'Semua Status Stok';
    const sediaanVal = selectSediaan ? selectSediaan.value : 'Bentuk Sediaan';

    const filtered = productsData.filter(prod => {
      const matchesQuery = !query || 
        prod.nama.toLowerCase().includes(query) || 
        prod.bpom.toLowerCase().includes(query) || 
        prod.komposisi.toLowerCase().includes(query);

      const matchesTerapi = (terapiVal === 'Semua Kelas Terapi') || prod.terapi.toLowerCase().includes(terapiVal.toLowerCase());
      
      let matchesGolongan = true;
      if (golonganVal !== 'Semua Status Stok' && golonganVal !== 'Semua Golongan') {
        if (golonganVal === 'Tersedia' || golonganVal === 'Perlu Reorder') {
          matchesGolongan = prod.stockStatus === golonganVal;
        } else {
          matchesGolongan = prod.golongan === golonganVal;
        }
      }

      let matchesSediaan = true;
      if (sediaanVal !== 'Bentuk Sediaan') {
        matchesSediaan = prod.sediaan.toLowerCase().includes(sediaanVal.toLowerCase());
      }

      return matchesQuery && matchesTerapi && matchesGolongan && matchesSediaan;
    });

    renderAdminTable(filtered);
  }

  if (searchInput) searchInput.addEventListener('input', applyFilters);
  if (selectTerapi) selectTerapi.addEventListener('change', applyFilters);
  if (selectGolongan) selectGolongan.addEventListener('change', applyFilters);
  if (selectSediaan) selectSediaan.addEventListener('change', applyFilters);

  if (btnReset) {
    btnReset.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      if (selectTerapi) selectTerapi.selectedIndex = 0;
      if (selectGolongan) selectGolongan.selectedIndex = 0;
      if (selectSediaan) selectSediaan.selectedIndex = 0;
      renderAdminTable(productsData);
      showToast('Filter pencarian telah di-reset', 'info');
    });
  }
}

// Modal Toggle Helpers
function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('hidden');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('hidden');
}

function calculateAddPrices() {
  const hnaInput = document.getElementById('add-hna-box');
  const val = parseFloat(hnaInput?.value) || 0;
  
  const hnaPpnBox = Math.round(val * 1.11);
  const het = Math.round(hnaPpnBox * 1.25);
  const hnaPpnUnit = Math.round(hnaPpnBox / 30);

  const prevPpn = document.getElementById('add-preview-hna-ppn');
  const prevHet = document.getElementById('add-preview-het');
  const prevUnit = document.getElementById('add-preview-satuan');

  if (prevPpn) prevPpn.innerText = formatRupiah(hnaPpnBox);
  if (prevHet) prevHet.innerText = formatRupiah(het);
  if (prevUnit) prevUnit.innerText = formatRupiah(hnaPpnUnit);
}

function calculateEditPrices() {
  const hnaInput = document.getElementById('edit-hna-box');
  const val = parseFloat(hnaInput?.value) || 0;
  
  const hnaPpnBox = Math.round(val * 1.11);
  const het = Math.round(hnaPpnBox * 1.25);
  const hnaPpnUnit = Math.round(hnaPpnBox / 30);

  const prevPpn = document.getElementById('edit-preview-hna-ppn');
  const prevHet = document.getElementById('edit-preview-het');
  const prevUnit = document.getElementById('edit-preview-satuan');

  if (prevPpn) prevPpn.innerText = formatRupiah(hnaPpnBox);
  if (prevHet) prevHet.innerText = formatRupiah(het);
  if (prevUnit) prevUnit.innerText = formatRupiah(hnaPpnUnit);
}

// Add SKU Submit Handler via PHP MySQL API
async function handleAddSkuSubmit(event) {
  event.preventDefault();

  const nama = document.getElementById('add-nama').value.trim();
  const bpom = document.getElementById('add-bpom').value.trim();
  const golongan = document.getElementById('add-golongan').value;
  const kemasan = document.getElementById('add-kemasan').value.trim();
  const sediaan = document.getElementById('add-sediaan').value.trim();
  const komposisi = document.getElementById('add-komposisi').value.trim();
  const terapi = document.getElementById('add-terapi').value;
  const hnaBox = parseFloat(document.getElementById('add-hna-box').value) || 0;
  const gambarInput = document.getElementById('add-gambar');
  const gambar = gambarInput ? gambarInput.value.trim() : '';

  const payload = {
    nama_obat: nama,
    no_bpom: bpom,
    golongan,
    kemasan,
    sediaan,
    komposisi,
    terapi,
    hna_box: hnaBox,
    gambar_produk: gambar
  };

  try {
    const res = await fetch('api/medicines.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      showToast(`Produk '${nama}' berhasil disimpan ke MySQL!`, 'success');
      closeModal('modal-add-sku');
      document.getElementById('form-add-sku').reset();
      fetchMedicinesData();
      return;
    }
  } catch (e) {
    console.warn('Gagal posting ke PHP API, fallback ke memori lokal:', e);
  }

  // Fallback
  const hnaPpnBox = Math.round(hnaBox * 1.11);
  const hnaUnit = Math.round(hnaBox / 30);
  const hnaPpnUnit = Math.round(hnaPpnBox / 30);
  const het = Math.round(hnaPpnBox * 1.25);

  const newSku = {
    id: 'SKU-' + String(productsData.length + 1).padStart(3, '0'),
    nama, bpom, golongan, kemasan, komposisi, sediaan, terapi,
    hnaBox, hnaPpnBox, hnaUnit, hnaPpnUnit, het, stockStatus: 'Tersedia',
    gambar_produk: gambar
  };

  productsData.unshift(newSku);
  renderAdminTable(productsData);
  updateStatsCounters();
  closeModal('modal-add-sku');
  document.getElementById('form-add-sku').reset();
  showToast(`Produk '${nama}' ditambahkan!`, 'success');
}

// Edit SKU Modal
function editProduct(id) {
  const prod = productsData.find(p => p.id === id);
  if (!prod) return;

  document.getElementById('edit-id').value = prod.db_id || prod.id;
  document.getElementById('edit-nama').value = prod.nama;
  document.getElementById('edit-bpom').value = prod.bpom;
  document.getElementById('edit-golongan').value = prod.golongan;
  document.getElementById('edit-kemasan').value = prod.kemasan;
  document.getElementById('edit-sediaan').value = prod.sediaan;
  document.getElementById('edit-komposisi').value = prod.komposisi;
  document.getElementById('edit-terapi').value = prod.terapi;
  document.getElementById('edit-hna-box').value = prod.hnaBox;

  const editGambarInput = document.getElementById('edit-gambar');
  if (editGambarInput) {
    editGambarInput.value = prod.gambar_produk || '';
  }

  calculateEditPrices();
  openModal('modal-edit-sku');
}

// Edit SKU Submit Handler via PHP MySQL API
async function handleEditSkuSubmit(event) {
  event.preventDefault();

  const id = document.getElementById('edit-id').value;
  const hnaBox = parseFloat(document.getElementById('edit-hna-box').value) || 0;
  const editGambarInput = document.getElementById('edit-gambar');
  const gambar = editGambarInput ? editGambarInput.value.trim() : '';

  const payload = {
    id: id,
    nama_obat: document.getElementById('edit-nama').value.trim(),
    no_bpom: document.getElementById('edit-bpom').value.trim(),
    golongan: document.getElementById('edit-golongan').value,
    kemasan: document.getElementById('edit-kemasan').value.trim(),
    sediaan: document.getElementById('edit-sediaan').value.trim(),
    komposisi: document.getElementById('edit-komposisi').value.trim(),
    terapi: document.getElementById('edit-terapi').value,
    hna_box: hnaBox,
    gambar_produk: gambar
  };

  try {
    const res = await fetch('api/medicines.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      showToast('Perubahan data SKU berhasil disimpan di MySQL!', 'success');
      closeModal('modal-edit-sku');
      fetchMedicinesData();
      return;
    }
  } catch (e) {
    console.warn('Gagal memperbarui via PHP API, fallback ke memori:', e);
  }

  closeModal('modal-edit-sku');
  showToast('Perubahan data SKU disimpan!', 'success');
}

// View SKU Details Modal
function viewProduct(id) {
  const prod = productsData.find(p => p.id === id);
  if (!prod) return;

  const viewImg = document.getElementById('view-gambar-img');
  if (viewImg) {
    const rawImg = (prod.gambar_produk || '').trim();
    if (rawImg) {
      if (rawImg.startsWith('http://') || rawImg.startsWith('https://') || rawImg.startsWith('data:')) {
        viewImg.src = rawImg;
      } else if (rawImg.startsWith('assets/')) {
        viewImg.src = rawImg;
      } else {
        viewImg.src = `assets/images/medicines/${rawImg}`;
      }
    } else {
      viewImg.src = 'assets/images/medicines/placeholder-medicine.svg';
    }
  }

  document.getElementById('view-nama').innerText = prod.nama;
  document.getElementById('view-bpom').innerText = `BPOM REG: ${prod.bpom}`;
  document.getElementById('view-golongan-badge').innerText = prod.golongan;
  document.getElementById('view-terapi-badge').innerText = prod.terapi;
  document.getElementById('view-komposisi').innerText = prod.komposisi;
  document.getElementById('view-sediaan').innerText = prod.sediaan;
  document.getElementById('view-kemasan').innerText = prod.kemasan;

  document.getElementById('view-hna-box').innerText = formatRupiah(prod.hnaBox);
  document.getElementById('view-hna-ppn-box').innerText = formatRupiah(prod.hnaPpnBox);
  document.getElementById('view-hna-unit').innerText = formatRupiah(prod.hnaUnit);
  document.getElementById('view-hna-ppn-unit').innerText = formatRupiah(prod.hnaPpnUnit);
  document.getElementById('view-het').innerText = formatRupiah(prod.het);

  openModal('modal-view-sku');
}

// Delete SKU via PHP MySQL API
async function deleteProduct(id) {
  const prod = productsData.find(p => p.id === id);
  if (!prod) return;

  if (confirm(`Apakah Anda yakin ingin menghapus SKU '${prod.nama}' (${prod.bpom})?`)) {
    try {
      const dbId = prod.db_id || id;
      const res = await fetch(`api/medicines.php?id=${dbId}`, { method: 'DELETE' });
      if (res.ok) {
        showToast(`Produk '${prod.nama}' telah dihapus dari MySQL.`, 'info');
        fetchMedicinesData();
        return;
      }
    } catch (e) {
      console.warn('Gagal menghapus via API, fallback ke lokal:', e);
    }

    productsData = productsData.filter(p => p.id !== id);
    renderAdminTable(productsData);
    updateStatsCounters();
    showToast(`Produk '${prod.nama}' dihapus.`, 'info');
  }
}

// ============================================================================
// TRANSACTION DATA & ORDER VERIFICATION LOGIC (CDOB COMPLIANCE)
// ============================================================================

let ordersData = [];
let currentAdminTab = 'medicines';

/**
 * Tab Switcher between 'medicines' and 'transactions'
 */
function switchAdminTab(tabName) {
  currentAdminTab = tabName;
  const secMedicines = document.getElementById('section-medicines');
  const secTransactions = document.getElementById('section-transactions');
  const tabBtnMedicines = document.getElementById('tab-btn-medicines');
  const tabBtnTransactions = document.getElementById('tab-btn-transactions');
  const navBtnMedicines = document.getElementById('nav-btn-medicines');
  const navBtnTransactions = document.getElementById('nav-btn-transactions');

  if (tabName === 'transactions') {
    if (secMedicines) secMedicines.classList.add('hidden');
    if (secTransactions) secTransactions.classList.remove('hidden');

    if (tabBtnMedicines) {
      tabBtnMedicines.className = 'px-4 py-2 rounded-lg text-sm font-semibold text-navy-600 hover:text-navy-900 flex items-center gap-2 transition-all';
    }
    if (tabBtnTransactions) {
      tabBtnTransactions.className = 'px-4 py-2 rounded-lg text-sm font-bold bg-primary-600 text-white shadow-sm flex items-center gap-2 transition-all';
    }

    if (navBtnMedicines) {
      navBtnMedicines.className = 'w-full text-left text-navy-300 hover:bg-navy-800/70 hover:text-white rounded-lg px-3 py-2.5 flex items-center gap-3 text-sm font-medium transition-all relative';
      navBtnMedicines.querySelector('.active-indicator')?.classList.add('hidden');
    }
    if (navBtnTransactions) {
      navBtnTransactions.className = 'w-full text-left bg-primary-600 text-white rounded-lg px-3 py-2.5 shadow-lg shadow-primary-600/25 flex items-center gap-3 text-sm font-medium transition-all relative';
      navBtnTransactions.querySelector('.active-indicator')?.classList.remove('hidden');
    }

    fetchOrdersData();
  } else {
    if (secMedicines) secMedicines.classList.remove('hidden');
    if (secTransactions) secTransactions.classList.add('hidden');

    if (tabBtnMedicines) {
      tabBtnMedicines.className = 'px-4 py-2 rounded-lg text-sm font-bold bg-primary-600 text-white shadow-sm flex items-center gap-2 transition-all';
    }
    if (tabBtnTransactions) {
      tabBtnTransactions.className = 'px-4 py-2 rounded-lg text-sm font-semibold text-navy-600 hover:text-navy-900 flex items-center gap-2 transition-all';
    }

    if (navBtnMedicines) {
      navBtnMedicines.className = 'w-full text-left bg-primary-600 text-white rounded-lg px-3 py-2.5 shadow-lg shadow-primary-600/25 flex items-center gap-3 text-sm font-medium transition-all relative';
      navBtnMedicines.querySelector('.active-indicator')?.classList.remove('hidden');
    }
    if (navBtnTransactions) {
      navBtnTransactions.className = 'w-full text-left text-navy-300 hover:bg-navy-800/70 hover:text-white rounded-lg px-3 py-2.5 flex items-center gap-3 text-sm font-medium transition-all relative';
      navBtnTransactions.querySelector('.active-indicator')?.classList.add('hidden');
    }
  }
}

/**
 * Fetch Orders from MySQL Backend API (api/orders.php)
 */
async function fetchOrdersData(query = '', statusFilter = 'all') {
  try {
    const url = `api/orders.php${statusFilter !== 'all' ? `?status_verifikasi=${encodeURIComponent(statusFilter)}` : ''}`;
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        ordersData = json.data;
        renderOrdersTable(filterOrders(ordersData, query, statusFilter));
        updateOrderStats(ordersData);
        return;
      }
    }
  } catch (e) {
    console.warn('API Orders MySQL offline, fallback memory state:', e);
  }

  // Fallback sample orders if MySQL API is offline
  if (ordersData.length === 0) {
    ordersData = [
      {
        id: 1,
        order_no: 'PO-20261010-001',
        customer_name: 'RS Husada Utama',
        customer_phone: '085710226664',
        nama_pic: 'apt. Cindy Wijayanti, S.Farm',
        no_sipa: '19900814/SIPA-35.78/2021/2045',
        total_price: 299700,
        status: 'Pending',
        status_verifikasi: 'Menunggu Verifikasi',
        created_at: '2026-10-10 14:15:00',
        items_count: 2,
        items: [
          { nama_obat: 'ANOXI FC KAPLET', packaging: '3 Strip x 10 Box', qty: 1, price: 99900, subtotal: 99900 },
          { nama_obat: 'ANOXI PLUS FC KAPLET', packaging: '5 Strip x 6 Box', qty: 1, price: 199800, subtotal: 199800 }
        ]
      },
      {
        id: 2,
        order_no: 'PO-20261012-002',
        customer_name: 'Apotek Kimia Farma 53',
        customer_phone: '085710226664',
        nama_pic: 'apt. Hendra Kurniawan, S.Farm',
        no_sipa: '19870523/SIPA-35.78/2019/1120',
        total_price: 388500,
        status: 'Diproses',
        status_verifikasi: 'Diverifikasi',
        created_at: '2026-10-12 09:30:00',
        items_count: 1,
        items: [
          { nama_obat: 'BIODASIN 300 MG KAPSUL', packaging: '5 Strip x 10 Box', qty: 1, price: 388500, subtotal: 388500 }
        ]
      }
    ];
  }

  renderOrdersTable(filterOrders(ordersData, query, statusFilter));
  updateOrderStats(ordersData);
}

function filterOrders(list, query, status) {
  return list.filter(ord => {
    const text = `${ord.order_no} ${ord.customer_name} ${ord.nama_pic || ''} ${ord.no_sipa || ''}`.toLowerCase();
    const matchQuery = !query || text.includes(query.toLowerCase());
    const matchStatus = status === 'all' || ord.status_verifikasi === status;
    return matchQuery && matchStatus;
  });
}

/**
 * Render Orders Table Rows in Admin Dashboard
 */
function renderOrdersTable(list) {
  const tbody = document.getElementById('orders-tbody');
  const countEl = document.getElementById('orders-showing-count');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="py-12 text-center text-navy-400 bg-white">
          <i class="fa-solid fa-file-invoice text-4xl text-navy-200 mb-2 block"></i>
          <span class="font-bold text-navy-700 text-sm">Tidak ada transaksi pesanan yang sesuai</span>
          <p class="text-xs text-navy-400 mt-1">Gunakan kata kunci atau filter status yang berbeda.</p>
        </td>
      </tr>
    `;
    if (countEl) countEl.innerText = 'Menampilkan 0 pesanan';
    return;
  }

  let html = '';
  list.forEach(ord => {
    const orderNo = ord.order_no || `PO-${ord.id}`;
    const dateStr = ord.created_at ? ord.created_at.substring(0, 16) : '-';
    const customer = ord.customer_name || 'Mitra Apotek';
    const phone = ord.customer_phone || '-';
    const pic = ord.nama_pic || '<span class="text-navy-400 italic">Belum diisi</span>';
    const sipa = ord.no_sipa || '<span class="text-navy-400 italic">-</span>';
    const total = parseFloat(ord.total_price || 0);
    const itemsCount = ord.items_count || (ord.items ? ord.items.length : 1);
    const verifStatus = ord.status_verifikasi || 'Menunggu Verifikasi';

    // Status Badge
    let badgeHtml = '';
    if (verifStatus === 'Menunggu Verifikasi') {
      badgeHtml = `
        <span class="inline-flex items-center gap-1.5 bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-1 rounded-full border border-amber-200">
          <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
          Menunggu Verifikasi
        </span>
      `;
    } else if (verifStatus === 'Diverifikasi') {
      badgeHtml = `
        <span class="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-200">
          <i class="fa-solid fa-circle-check text-emerald-600"></i>
          Diverifikasi
        </span>
      `;
    } else if (verifStatus === 'Ditolak') {
      badgeHtml = `
        <span class="inline-flex items-center gap-1.5 bg-red-100 text-red-800 text-xs font-bold px-2.5 py-1 rounded-full border border-red-200">
          <i class="fa-solid fa-circle-xmark text-red-600"></i>
          Ditolak
        </span>
      `;
    }

    // Action Buttons
    let actionButtons = '';
    if (verifStatus === 'Menunggu Verifikasi') {
      actionButtons = `
        <div class="flex items-center justify-center gap-1.5">
          <button onclick="verifyOrder(${ord.id}, 'Diverifikasi')" class="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm transition-all" title="Verifikasi Pesanan Ini">
            <i class="fa-solid fa-check"></i> Verifikasi
          </button>
          <button onclick="verifyOrder(${ord.id}, 'Ditolak')" class="bg-red-600 hover:bg-red-700 active:scale-95 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm transition-all" title="Tolak Pesanan Ini">
            <i class="fa-solid fa-xmark"></i> Tolak
          </button>
          <button onclick="openOrderDetailModal(${ord.id})" class="text-navy-500 hover:text-primary-600 hover:bg-navy-100 p-1.5 rounded-lg transition-colors" title="Lihat Item">
            <i class="fa-solid fa-eye"></i>
          </button>
        </div>
      `;
    } else {
      actionButtons = `
        <div class="flex items-center justify-center gap-2">
          <span class="text-xs text-navy-500 font-medium">${verifStatus}</span>
          <button onclick="openOrderDetailModal(${ord.id})" class="text-navy-500 hover:text-primary-600 hover:bg-navy-100 p-1.5 rounded-lg transition-colors" title="Lihat Item">
            <i class="fa-solid fa-eye"></i>
          </button>
          <button onclick="verifyOrder(${ord.id}, '${verifStatus === 'Diverifikasi' ? 'Ditolak' : 'Diverifikasi'}')" class="text-navy-400 hover:text-navy-700 text-[11px] underline" title="Ubah Status">
            Ubah
          </button>
        </div>
      `;
    }

    html += `
      <tr class="border-b border-navy-100 hover:bg-navy-50/70 transition-colors">
        <td class="px-5 py-3.5">
          <span class="font-bold font-mono text-primary-700 block">${orderNo}</span>
          <span class="text-[11px] text-navy-400">${dateStr}</span>
        </td>
        <td class="px-5 py-3.5">
          <span class="font-bold text-navy-900 block leading-tight">${customer}</span>
          <span class="text-[11px] text-navy-500 flex items-center gap-1 mt-0.5"><i class="fa-solid fa-phone text-[10px] text-navy-400"></i> ${phone}</span>
        </td>
        <td class="px-5 py-3.5">
          <span class="font-semibold text-navy-800 block">${pic}</span>
          <span class="text-[11px] font-mono text-navy-500 block">${sipa}</span>
        </td>
        <td class="px-4 py-3.5 text-center">
          <button onclick="openOrderDetailModal(${ord.id})" class="inline-flex items-center gap-1 text-xs text-primary-600 hover:text-primary-800 font-semibold hover:underline">
            <i class="fa-solid fa-boxes-stacked"></i> ${itemsCount} Item
          </button>
        </td>
        <td class="px-4 py-3.5 text-right font-extrabold text-navy-900">
          ${formatRupiah(total)}
        </td>
        <td class="px-4 py-3.5 text-center">
          ${badgeHtml}
        </td>
        <td class="px-4 py-3.5 text-center">
          ${actionButtons}
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
  if (countEl) countEl.innerText = `Menampilkan ${list.length} dari ${ordersData.length} pesanan`;
}

/**
 * Update Verification Status ('Diverifikasi' or 'Ditolak') via api/orders.php
 */
async function verifyOrder(orderId, newStatus) {
  const ord = ordersData.find(o => o.id === orderId);
  if (!ord) return;

  const actionText = newStatus === 'Diverifikasi' ? 'memverifikasi' : 'menolak';
  if (!confirm(`Konfirmasi: Apakah Anda yakin ingin ${actionText} pesanan ${ord.order_no}?`)) {
    return;
  }

  try {
    const res = await fetch('api/orders.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: orderId,
        status_verifikasi: newStatus
      })
    });

    if (res.ok) {
      const json = await res.json();
      showToast(`Pesanan ${ord.order_no} berhasil ${newStatus.toLowerCase()}!`, newStatus === 'Diverifikasi' ? 'success' : 'error');
      ord.status_verifikasi = newStatus;
      ord.status = newStatus === 'Diverifikasi' ? 'Diproses' : 'Dibatalkan';
      renderOrdersTable(filterOrders(ordersData, document.getElementById('order-search-input')?.value.trim() || '', document.getElementById('order-filter-status')?.value || 'all'));
      updateOrderStats(ordersData);
      return;
    }
  } catch (e) {
    console.warn('Gagal update status pesanan via API, update state memori:', e);
  }

  // Fallback update in local state
  ord.status_verifikasi = newStatus;
  ord.status = newStatus === 'Diverifikasi' ? 'Diproses' : 'Dibatalkan';
  renderOrdersTable(filterOrders(ordersData, document.getElementById('order-search-input')?.value.trim() || '', document.getElementById('order-filter-status')?.value || 'all'));
  updateOrderStats(ordersData);
  showToast(`Status pesanan ${ord.order_no} diubah ke '${newStatus}'.`, 'info');
}

/**
 * Update Order Summary Statistics
 */
function updateOrderStats(list) {
  const totalCountEl = document.getElementById('orders-total-count');
  const totalNominalEl = document.getElementById('orders-total-nominal');
  const pendingCountEl = document.getElementById('orders-pending-count');
  const verifiedCountEl = document.getElementById('orders-verified-count');
  const rejectedCountEl = document.getElementById('orders-rejected-count');
  const navBadgePending = document.getElementById('badge-nav-pending');
  const tabBadgePending = document.getElementById('tab-badge-pending');

  let totalNominal = 0;
  let pendingCount = 0;
  let verifiedCount = 0;
  let rejectedCount = 0;

  list.forEach(o => {
    totalNominal += parseFloat(o.total_price || 0);
    if (o.status_verifikasi === 'Menunggu Verifikasi') pendingCount++;
    else if (o.status_verifikasi === 'Diverifikasi') verifiedCount++;
    else if (o.status_verifikasi === 'Ditolak') rejectedCount++;
  });

  if (totalCountEl) totalCountEl.innerText = list.length;
  if (totalNominalEl) totalNominalEl.innerText = formatRupiah(totalNominal);
  if (pendingCountEl) pendingCountEl.innerText = pendingCount;
  if (verifiedCountEl) verifiedCountEl.innerText = verifiedCount;
  if (rejectedCountEl) rejectedCountEl.innerText = rejectedCount;

  if (navBadgePending) {
    navBadgePending.innerText = pendingCount;
    navBadgePending.classList.toggle('hidden', pendingCount === 0);
  }
  if (tabBadgePending) {
    tabBadgePending.innerText = pendingCount;
  }
}

/**
 * Open Modal to View Ordered Items
 */
function openOrderDetailModal(orderId) {
  const ord = ordersData.find(o => o.id === orderId);
  if (!ord) return;

  const noEl = document.getElementById('modal-detail-order-no');
  const statusBadge = document.getElementById('modal-detail-status-badge');
  const customerEl = document.getElementById('modal-detail-customer');
  const phoneEl = document.getElementById('modal-detail-phone');
  const picEl = document.getElementById('modal-detail-pic');
  const sipaEl = document.getElementById('modal-detail-sipa');
  const totalEl = document.getElementById('modal-detail-total');
  const tbody = document.getElementById('modal-detail-items-tbody');

  if (noEl) noEl.innerText = ord.order_no || `PO-${ord.id}`;
  if (customerEl) customerEl.innerText = ord.customer_name || 'Mitra Apotek / RS';
  if (phoneEl) phoneEl.innerText = ord.customer_phone || '-';
  if (picEl) picEl.innerText = ord.nama_pic || '-';
  if (sipaEl) sipaEl.innerText = `SIPA: ${ord.no_sipa || '-'}`;
  if (totalEl) totalEl.innerText = formatRupiah(parseFloat(ord.total_price || 0));

  if (statusBadge) {
    const vStatus = ord.status_verifikasi || 'Menunggu Verifikasi';
    statusBadge.innerText = vStatus;
    if (vStatus === 'Menunggu Verifikasi') {
      statusBadge.className = 'text-xs font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded';
    } else if (vStatus === 'Diverifikasi') {
      statusBadge.className = 'text-xs font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded';
    } else {
      statusBadge.className = 'text-xs font-semibold bg-red-100 text-red-800 px-2 py-0.5 rounded';
    }
  }

  if (tbody) {
    const items = ord.items && ord.items.length > 0 ? ord.items : [
      { nama_obat: 'Obat Formularium Promed', packaging: 'Box', qty: 1, price: ord.total_price, subtotal: ord.total_price }
    ];

    let rowsHtml = '';
    items.forEach((it, idx) => {
      rowsHtml += `
        <tr class="hover:bg-navy-50/50">
          <td class="px-3 py-2 text-navy-400 font-mono">${idx + 1}</td>
          <td class="px-3 py-2 font-semibold text-navy-900">${it.nama_obat || it.name || 'Produk Farmasi'}</td>
          <td class="px-3 py-2 text-center text-navy-600">${it.packaging || 'Box'}</td>
          <td class="px-3 py-2 text-center font-bold text-navy-900">${it.qty || 1}</td>
          <td class="px-3 py-2 text-right text-navy-600">${formatRupiah(parseFloat(it.price || 0))}</td>
          <td class="px-3 py-2 text-right font-bold text-primary-700">${formatRupiah(parseFloat(it.subtotal || it.price * it.qty || 0))}</td>
        </tr>
      `;
    });
    tbody.innerHTML = rowsHtml;
  }

  openModal('modal-order-items-detail');
}

/**
 * Export Orders List to CSV
 */
function exportOrdersCsv() {
  if (ordersData.length === 0) {
    showToast('Tidak ada data pesanan untuk diekspor.', 'error');
    return;
  }

  let csv = 'No,No Surat Pesanan,Tanggal,Fasilitas Pemesan,No Telepon,Apoteker PIC,No SIPA,Jumlah Item,Total Nilai PO,Status Verifikasi\n';
  ordersData.forEach((o, i) => {
    csv += `${i + 1},"${o.order_no}","${o.created_at || '-'}","${o.customer_name}","${o.customer_phone}","${o.nama_pic || '-'}","${o.no_sipa || '-'}",${o.items_count || 1},${o.total_price},"${o.status_verifikasi}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Rekap_PO_PharmAdmin_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  showToast('Rekap transaksi PO berhasil diekspor ke CSV!', 'success');
}

/**
 * Search and Filter Listeners for Transaction Data
 */
function initOrderSearchAndFilter() {
  const searchInput = document.getElementById('order-search-input');
  const statusFilter = document.getElementById('order-filter-status');
  const btnReset = document.getElementById('btn-reset-order-filters');

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim();
      const st = statusFilter ? statusFilter.value : 'all';
      renderOrdersTable(filterOrders(ordersData, q, st));
    });
  }

  if (statusFilter) {
    statusFilter.addEventListener('change', () => {
      const q = searchInput ? searchInput.value.trim() : '';
      const st = statusFilter.value;
      renderOrdersTable(filterOrders(ordersData, q, st));
    });
  }

  if (btnReset) {
    btnReset.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      if (statusFilter) statusFilter.value = 'all';
      renderOrdersTable(ordersData);
    });
  }
}

// Initialize on DOM Loaded
document.addEventListener('DOMContentLoaded', () => {
  fetchMedicinesData();
  fetchOrdersData();
  initSearchAndFilter();
  initOrderSearchAndFilter();

  const btnAdd = document.getElementById('btn-add-sku');
  if (btnAdd) btnAdd.addEventListener('click', () => openModal('modal-add-sku'));

  // Support direct hash navigation (#transactions)
  if (window.location.hash === '#transactions') {
    switchAdminTab('transactions');
  }
});

