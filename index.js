/**
 * PharmAdmin - E-Catalogue Interactive Functionality
 * Dynamic Product Grid Rendering (83 Medicine SKUs from MySQL API)
 * Levenshtein Distance Search & Automated WhatsApp Checkout Flow
 * PT. Promed Raharjo
 */

let cartState = [];
let allMedicinesFromApi = [];

document.addEventListener('DOMContentLoaded', () => {
    initMobileMenu();
    initStaffPortalButton();
    loadCatalogFromApi();
    initSearchAndFilter();
    initCategoryPills();
    initWishlist();
    initViewSwitcher();
    initCartDrawer();
    initOrderVerificationModal();
    initProductDetailModal();
    initProductCardClick();
    initAddToCartButtons();
    updateCartUI();

    // Check for auth alert if redirected from restricted page (sales_dashboard)
    const authAlert = sessionStorage.getItem('pharmadmin_auth_alert');
    if (authAlert) {
        sessionStorage.removeItem('pharmadmin_auth_alert');
        setTimeout(() => {
            if (typeof showToast === 'function') {
                showToast(authAlert, 'warning');
            }
            if (window.PharmAuth && typeof window.PharmAuth.openLoginModal === 'function') {
                window.PharmAuth.openLoginModal('sales_dashboard.html');
            }
        }, 400);
    }
});

/**
 * Helper: Format Number as Indonesian Rupiah
 */
function formatRupiah(num) {
    if (isNaN(num) || num === null) return 'Rp 0';
    return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

/**
 * 1. Mobile Menu Toggle
 */
function initMobileMenu() {
    const menuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('hidden');
        });
    }
}

/**
 * 1b. Staff Portal Navigation Button (Admin/Sales Login Trigger)
 */
function initStaffPortalButton() {
    const handlePortalClick = (e) => {
        e.preventDefault();
        if (window.PharmAuth && typeof window.PharmAuth.isLoggedIn === 'function' && window.PharmAuth.isLoggedIn()) {
            window.location.href = 'admin_dashboard.html';
        } else if (window.PharmAuth && typeof window.PharmAuth.openLoginModal === 'function') {
            window.PharmAuth.openLoginModal('admin_dashboard.html');
        } else {
            window.location.href = 'admin_dashboard.html';
        }
    };

    const btnDesk = document.getElementById('btn-portal-staf');
    if (btnDesk) {
        btnDesk.addEventListener('click', handlePortalClick);
    }

    const btnMobile = document.getElementById('btn-portal-staf-mobile');
    if (btnMobile) {
        btnMobile.addEventListener('click', handlePortalClick);
    }

    // Check if user is already logged in, update label
    if (window.PharmAuth && typeof window.PharmAuth.getCurrentUser === 'function') {
        const user = window.PharmAuth.getCurrentUser();
        if (user && user.isLoggedIn) {
            const labels = document.querySelectorAll('.auth-btn-label');
            labels.forEach(l => l.textContent = 'Dashboard Admin');
        }
    }
}

/**
 * 2. Load & Render 83 SKUs Catalog from PHP MySQL API
 */
async function loadCatalogFromApi(query = '', category = 'all') {
    const container = document.getElementById('products-container');
    if (!container) return;

    // Show loading skeleton / spinner
    if (allMedicinesFromApi.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-16 text-center text-navy-400">
                <i class="fa-solid fa-spinner animate-spin text-4xl text-primary-600 mb-3"></i>
                <p class="font-bold text-navy-700 text-base">Memuat Katalog 83 SKU Obat dari Database MySQL...</p>
                <p class="text-xs text-navy-400 mt-1">Sistem sedang menghubungkan ke api/medicines.php</p>
            </div>
        `;
    }

    try {
        const url = `api/medicines.php?q=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}`;
        const response = await fetch(url);

        if (response.ok) {
            const json = await response.json();
            if (json.success && json.data && json.data.items) {
                allMedicinesFromApi = json.data.items;

                // Handle Typo Suggestion dynamically from Backend Levenshtein Engine
                const levSuggestion = json.data.levenshtein_suggestion;
                const typoContainer = document.getElementById('typo-suggestion-container');
                const levLink = document.getElementById('levenshtein-link');

                if (typoContainer && levLink) {
                    if (levSuggestion && query.trim().length >= 2 && query.trim().toLowerCase() !== levSuggestion.toLowerCase()) {
                        levLink.textContent = levSuggestion;
                        typoContainer.classList.remove('hidden');
                    } else {
                        typoContainer.classList.add('hidden');
                    }
                }

                // Render dynamic cards to grid
                renderProductsGrid(allMedicinesFromApi);

                const counter = document.getElementById('product-count');
                if (counter) {
                    counter.textContent = `${json.data.total} Produk ditemukan`;
                }
                return;
            }
        }
    } catch (e) {
        console.warn('API Medicines MySQL offline, fallback to 83 SKU client dataset:', e);
    }

    // Hide typo suggestion in fallback mode if not applicable
    const typoContainer = document.getElementById('typo-suggestion-container');
    if (typoContainer) {
        typoContainer.classList.add('hidden');
    }

    // Fallback Local Dataset (83 SKUs) if MySQL API is offline
    if (allMedicinesFromApi.length === 0) {
        allMedicinesFromApi = generateFallback83Medicines();
    }

    let filtered = allMedicinesFromApi.filter(med => {
        const text = `${med.nama_obat} ${med.komposisi} ${med.terapi} ${med.no_bpom}`.toLowerCase();
        const matchesQuery = !query || text.includes(query.toLowerCase());

        let matchesCat = true;
        if (category === 'keras') matchesCat = med.golongan === 'Obat Keras';
        else if (category === 'bebas') matchesCat = med.golongan === 'Obat Bebas';
        else if (category === 'suplemen') matchesCat = med.golongan === 'Suplemen';

        return matchesQuery && matchesCat;
    });

    renderProductsGrid(filtered);

    const counter = document.getElementById('product-count');
    if (counter) {
        counter.textContent = `${filtered.length} Produk ditemukan`;
    }
}

/**
 * 3. Render Product Cards Dynamically into DOM Grid
 */
function renderProductsGrid(products) {
    const container = document.getElementById('products-container');
    if (!container) return;

    if (products.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-16 text-center text-navy-400 bg-white rounded-2xl border border-navy-100 shadow-sm p-8">
                <i class="fa-solid fa-box-open text-5xl text-navy-300 mb-4 block"></i>
                <h3 class="text-lg font-bold text-navy-800">Tidak ada produk obat yang cocok</h3>
                <p class="text-xs text-navy-500 mt-1">Coba sesuaikan kata kunci pencarian atau periksa kembali ejaan nama obat.</p>
            </div>
        `;
        return;
    }

    let html = '';

    products.forEach(med => {
        const name = med.nama_obat || 'PRODUK FARMASI';
        const bpom = med.no_bpom || '-';
        const golongan = med.golongan || 'Obat Keras';
        const kemasan = med.kemasan || 'Box';
        const komposisi = med.komposisi || '-';
        const terapi = med.terapi || 'Formularium Promed';
        const priceBox = parseFloat(med.hna_ppn_box || med.hnaPpnBox || 0);
        const priceUnit = parseFloat(med.hna_ppn_unit || med.hnaPpnUnit || priceBox / 30);
        const hetPrice = parseFloat(med.het || priceBox * 1.25);

        // Resolve Medicine Packaging Photo
        const rawImg = (med.gambar_produk || med.gambar || '').trim();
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

        // Styling Badges based on Category
        let badgeHtml = `<div class="absolute top-2.5 left-2.5 bg-red-600/95 backdrop-blur-xs text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs z-10"><i class="fa-solid fa-prescription"></i> Obat Keras</div>`;
        let tagColor = 'bg-indigo-100 text-indigo-800';

        if (golongan === 'Obat Bebas') {
            badgeHtml = `<div class="absolute top-2.5 left-2.5 bg-emerald-600/95 backdrop-blur-xs text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs z-10"><i class="fa-solid fa-leaf"></i> Obat Bebas</div>`;
            tagColor = 'bg-amber-100 text-amber-800';
        } else if (golongan === 'Suplemen') {
            badgeHtml = `<div class="absolute top-2.5 left-2.5 bg-blue-600/95 backdrop-blur-xs text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs z-10"><i class="fa-solid fa-shield-virus"></i> Suplemen Kesehatan</div>`;
            tagColor = 'bg-teal-100 text-teal-800';
        }

        html += `
            <article class="medicine-card bg-white rounded-xl border border-navy-100 shadow-sm hover:shadow-lg hover:border-primary-200 transition-all duration-300 overflow-hidden group flex flex-col cursor-pointer"
                     data-id="${med.id || med.sku_code}">
                <!-- Product Packaging Media Container -->
                <div class="relative w-full aspect-[4/3] bg-slate-50 border-b border-navy-100 flex items-center justify-center p-3.5 overflow-hidden rounded-t-xl">
                    <img src="${imgSrc}" 
                         alt="${name}" 
                         class="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105 select-none"
                         onerror="this.onerror=null; this.src='assets/images/medicines/placeholder-medicine.svg';" 
                         loading="lazy">
                    ${badgeHtml}
                    <button class="fav-btn absolute top-2.5 right-2.5 text-navy-400 hover:text-red-500 bg-white/90 backdrop-blur-xs w-7 h-7 rounded-full shadow-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 z-10" 
                            title="Simpan ke Favorit"
                            onclick="event.stopPropagation();">
                        <i class="fa-regular fa-heart text-xs"></i>
                    </button>
                </div>
                <div class="p-4 flex-1 flex flex-col">
                    <span class="${tagColor} text-[10px] font-semibold px-2 py-0.5 rounded-md mb-2 w-max truncate max-w-full">${terapi}</span>
                    <h3 class="font-bold text-navy-900 text-sm leading-tight group-hover:text-primary-700 transition-colors line-clamp-1">${name}</h3>
                    <p class="text-[12px] text-navy-500 mt-1 line-clamp-2">${komposisi}</p>
                    <div class="flex items-center justify-between mt-2 pt-2 border-t border-navy-50 text-[11px] text-navy-400">
                        <span class="truncate max-w-[140px]"><i class="fa-solid fa-box text-navy-300 mr-1"></i>${kemasan}</span>
                        <span class="font-medium text-navy-600 whitespace-nowrap">Satuan: ${formatRupiah(priceUnit)}</span>
                    </div>
                    <div class="my-3 border-t border-navy-100 w-full"></div>
                    <div class="mt-auto">
                        <div class="flex items-baseline justify-between">
                            <div>
                                <span class="text-lg font-extrabold text-primary-700">${formatRupiah(priceBox)}</span>
                                <span class="text-xs text-navy-400">/Box</span>
                            </div>
                            <span class="text-[10px] text-navy-400 font-medium">HET: ${formatRupiah(hetPrice)}</span>
                        </div>
                        <p class="text-[10px] text-navy-400 mb-3">Harga HNA + PPN 11% &bull; BPOM: ${bpom}</p>
                        <button class="add-to-cart-btn w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-2.5 rounded-lg text-sm transition-all active:scale-[0.97] flex items-center justify-center gap-2 shadow-sm shadow-primary-600/20"
                            data-name="${name}" data-price="${priceBox}" data-packaging="${kemasan}"
                            onclick="event.stopPropagation();">
                            <i class="fa-solid fa-cart-plus"></i> Tambah ke Keranjang
                        </button>
                    </div>
                </div>
            </article>
        `;
    });

    container.innerHTML = html;
}

/**
 * 4. Live Search & Typo Suggestion Handling
 */
function initSearchAndFilter() {
    const searchInput = document.getElementById('hero-search-input');
    const searchBtn = document.getElementById('hero-search-btn');
    const levenshteinLink = document.getElementById('levenshtein-link');
    const typoContainer = document.getElementById('typo-suggestion-container');

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            const query = searchInput.value.trim();
            if (!query && typoContainer) {
                typoContainer.classList.add('hidden');
            }
            const activePill = document.querySelector('.cat-pill.active');
            const category = activePill ? (activePill.getAttribute('data-category') || 'all') : 'all';
            loadCatalogFromApi(query, category);
        });
    }

    if (searchBtn && searchInput) {
        searchBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const query = searchInput.value.trim();
            const activePill = document.querySelector('.cat-pill.active');
            const category = activePill ? (activePill.getAttribute('data-category') || 'all') : 'all';
            loadCatalogFromApi(query, category);
            scrollToProducts();
        });
    }

    if (levenshteinLink && searchInput) {
        levenshteinLink.addEventListener('click', () => {
            const suggestedText = levenshteinLink.textContent.trim();
            searchInput.value = suggestedText;
            if (typoContainer) {
                typoContainer.classList.add('hidden');
            }
            const activePill = document.querySelector('.cat-pill.active');
            const category = activePill ? (activePill.getAttribute('data-category') || 'all') : 'all';
            loadCatalogFromApi(suggestedText, category);
            showToast(`Menampilkan hasil pencarian untuk: '${suggestedText}'`, 'info');
            scrollToProducts();
        });
    }
}

function scrollToProducts() {
    const container = document.getElementById('products-container');
    if (container) {
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

/**
 * 5. Category Pills Toggle & Filtering
 */
function initCategoryPills() {
    const pills = document.querySelectorAll('.cat-pill');
    pills.forEach(pill => {
        pill.addEventListener('click', function () {
            pills.forEach(p => {
                p.classList.remove('bg-navy-900', 'text-white', 'shadow-md', 'active');
                p.classList.add('bg-white', 'text-navy-600');
            });

            this.classList.remove('bg-white', 'text-navy-600');
            this.classList.add('bg-navy-900', 'text-white', 'shadow-md', 'active');

            const category = this.getAttribute('data-category') || 'all';
            const searchInput = document.getElementById('hero-search-input');
            const query = searchInput ? searchInput.value.trim() : '';

            loadCatalogFromApi(query, category);
        });
    });
}

/**
 * 6. Wishlist / Favorites Toggle
 */
function initWishlist() {
    document.addEventListener('click', (e) => {
        const heartBtn = e.target.closest('button');
        if (heartBtn && heartBtn.querySelector('.fa-heart')) {
            e.preventDefault();
            e.stopPropagation();
            const icon = heartBtn.querySelector('.fa-heart');
            if (icon.classList.contains('fa-regular')) {
                icon.classList.remove('fa-regular', 'text-navy-300');
                icon.classList.add('fa-solid', 'text-red-500');
                showToast('Ditambahkan ke Produk Favorit', 'success');
            } else {
                icon.classList.remove('fa-solid', 'text-red-500');
                icon.classList.add('fa-regular', 'text-navy-300');
                showToast('Dihapus dari Produk Favorit', 'info');
            }
        }
    });
}

/**
 * 7. Grid vs List View Switcher
 */
function initViewSwitcher() {
    const gridBtn = document.getElementById('view-grid-btn');
    const listBtn = document.getElementById('view-list-btn');
    const container = document.getElementById('products-container');

    if (!gridBtn || !listBtn || !container) return;

    gridBtn.addEventListener('click', () => {
        container.className = 'max-w-7xl mx-auto px-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5';
        gridBtn.className = 'p-1.5 bg-white text-primary-600 rounded shadow-sm text-xs';
        listBtn.className = 'p-1.5 text-navy-500 hover:text-navy-700 rounded text-xs';
    });

    listBtn.addEventListener('click', () => {
        container.className = 'max-w-7xl mx-auto px-4 grid grid-cols-1 gap-4';
        listBtn.className = 'p-1.5 bg-white text-primary-600 rounded shadow-sm text-xs';
        gridBtn.className = 'p-1.5 text-navy-500 hover:text-navy-700 rounded text-xs';
    });
}

/**
 * 8. Add To Cart Buttons Logic
 */
function initAddToCartButtons() {
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('.add-to-cart-btn');
        if (!btn) return;
        e.stopPropagation();

        const article = btn.closest('article');
        if (!article) return;

        const title = btn.getAttribute('data-name') || (article.querySelector('h3') ? article.querySelector('h3').innerText : 'Produk Farmasi');
        const priceAttr = btn.getAttribute('data-price');
        const priceText = article.querySelector('.text-primary-700') ? article.querySelector('.text-primary-700').innerText : '0';
        const numericPrice = priceAttr ? parseFloat(priceAttr) : (parseInt(priceText.replace(/[^0-9]/g, '')) || 0);
        const packaging = btn.getAttribute('data-packaging') || (article.querySelector('.fa-box') ? article.querySelector('.fa-box').parentElement.innerText : 'Box');

        const existingItem = cartState.find(item => item.name === title);
        if (existingItem) {
            existingItem.qty += 1;
        } else {
            cartState.push({
                id: Date.now(),
                name: title,
                price: numericPrice,
                priceFormatted: formatRupiah(numericPrice),
                packaging: packaging,
                qty: 1
            });
        }

        updateCartUI();

        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Ditambahkan';
        btn.classList.replace('bg-primary-600', 'bg-emerald-600');
        btn.classList.replace('hover:bg-primary-700', 'hover:bg-emerald-700');

        setTimeout(() => {
            btn.innerHTML = originalHtml;
            btn.classList.replace('bg-emerald-600', 'bg-primary-600');
            btn.classList.replace('hover:bg-emerald-700', 'hover:bg-primary-700');
        }, 1200);

        showToast(`${title} ditambahkan ke Keranjang`, 'success');
    });
}

/**
 * 9. Cart Drawer & Verification Modal Flow
 */
function initCartDrawer() {
    const navCartBtn = document.getElementById('nav-cart-btn');
    const floatingWaBtn = document.getElementById('floating-wa-btn');
    const overlay = document.getElementById('cart-drawer-overlay');
    const drawer = document.getElementById('cart-drawer');
    const closeBtn = document.getElementById('close-cart-btn');
    const checkoutBtn = document.getElementById('checkout-wa-btn');

    function openCart(e) {
        if (e) e.preventDefault();
        if (overlay && drawer) {
            overlay.classList.remove('hidden');
            setTimeout(() => {
                drawer.classList.remove('translate-x-full');
            }, 10);
        }
    }

    function closeCart() {
        if (overlay && drawer) {
            drawer.classList.add('translate-x-full');
            setTimeout(() => {
                overlay.classList.add('hidden');
            }, 300);
        }
    }

    if (navCartBtn) navCartBtn.addEventListener('click', openCart);
    if (floatingWaBtn) floatingWaBtn.addEventListener('click', openCart);
    if (closeBtn) closeBtn.addEventListener('click', closeCart);
    if (overlay) {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeCart();
        });
    }

    // Step 1: Open Verification Modal before proceeding to WhatsApp
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', () => {
            if (cartState.length === 0) {
                showToast('Keranjang Anda masih kosong!', 'error');
                return;
            }

            // Close cart drawer then open verification modal
            closeCart();
            openOrderVerificationModal();
        });
    }
}

/**
 * Open & Populate Order Verification Modal (PIC, SIPA, Summary Items, Total)
 */
function openOrderVerificationModal() {
    const modal = document.getElementById('modal-order-verification');
    const summaryContainer = document.getElementById('verification-items-summary');
    const countBadge = document.getElementById('verification-item-count');
    const totalPriceEl = document.getElementById('verification-total-price');

    if (!modal) return;

    // Calculate total and render item list
    let grandTotal = 0;
    let summaryHtml = '';

    cartState.forEach((item, index) => {
        const subtotal = item.price * item.qty;
        grandTotal += subtotal;

        summaryHtml += `
            <div class="pt-2 pb-1 flex items-start justify-between gap-3">
                <div class="min-w-0">
                    <p class="font-bold text-navy-900 text-xs">${index + 1}. ${item.name}</p>
                    <p class="text-[11px] text-navy-500">${item.qty} ${item.packaging} &bull; @ ${formatRupiah(item.price)}</p>
                </div>
                <div class="text-right whitespace-nowrap">
                    <span class="font-bold text-primary-700 text-xs">${formatRupiah(subtotal)}</span>
                </div>
            </div>
        `;
    });

    if (summaryContainer) summaryContainer.innerHTML = summaryHtml;
    if (countBadge) countBadge.textContent = `${cartState.length} Item`;
    if (totalPriceEl) totalPriceEl.textContent = formatRupiah(grandTotal);

    modal.classList.remove('hidden');
}

function closeOrderVerificationModal() {
    const modal = document.getElementById('modal-order-verification');
    if (modal) modal.classList.add('hidden');
}

/**
 * 9b. Product Detail Modal & Card Click Handler
 */
let currentDetailMedicine = null;

function bukaModalDetail(id_obat) {
    const modal = document.getElementById('modal-product-detail');
    if (!modal) return;

    // Find medicine object by id or sku_code
    const med = allMedicinesFromApi.find(m => String(m.id) === String(id_obat) || String(m.sku_code) === String(id_obat));
    if (!med) {
        console.warn('Data obat tidak ditemukan untuk ID / SKU:', id_obat);
        return;
    }

    currentDetailMedicine = med;

    const name = med.nama_obat || 'PRODUK FARMASI';
    const bpom = med.no_bpom || '-';
    const golongan = med.golongan || 'Obat Keras';
    const kemasan = med.kemasan || 'Box';
    const komposisi = med.komposisi || '-';
    const sediaan = med.sediaan || 'Sediaan Farmasi Terstandar';
    const terapi = med.terapi || 'Formularium Promed';
    const skuCode = med.sku_code || `SKU-${String(med.id || '000').padStart(3, '0')}`;
    const priceBox = parseFloat(med.hna_ppn_box || med.hnaPpnBox || 0);
    const priceUnit = parseFloat(med.hna_ppn_unit || med.hnaPpnUnit || priceBox / 30);
    const hetPrice = parseFloat(med.het || priceBox * 1.25);

    // Image resolution
    const rawImg = (med.gambar_produk || med.gambar || '').trim();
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

    // Populate modal fields
    const imgElem = document.getElementById('detail-img');
    if (imgElem) {
        imgElem.src = imgSrc;
        imgElem.alt = name;
    }

    const badgeElem = document.getElementById('detail-golongan-badge');
    if (badgeElem) {
        if (golongan === 'Obat Bebas') {
            badgeElem.className = 'absolute top-2.5 left-2.5 bg-emerald-600/95 backdrop-blur-xs text-white text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-md flex items-center gap-1 shadow-xs';
            badgeElem.innerHTML = '<i class="fa-solid fa-leaf"></i> Obat Bebas';
        } else if (golongan === 'Suplemen') {
            badgeElem.className = 'absolute top-2.5 left-2.5 bg-blue-600/95 backdrop-blur-xs text-white text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-md flex items-center gap-1 shadow-xs';
            badgeElem.innerHTML = '<i class="fa-solid fa-shield-virus"></i> Suplemen Kesehatan';
        } else {
            badgeElem.className = 'absolute top-2.5 left-2.5 bg-red-600/95 backdrop-blur-xs text-white text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-md flex items-center gap-1 shadow-xs';
            badgeElem.innerHTML = '<i class="fa-solid fa-prescription"></i> Obat Keras';
        }
    }

    const nameElem = document.getElementById('detail-nama');
    if (nameElem) nameElem.textContent = name;

    const bpomElem = document.getElementById('detail-bpom');
    if (bpomElem) bpomElem.textContent = bpom;

    const terapiElem = document.getElementById('detail-terapi');
    if (terapiElem) terapiElem.textContent = terapi;

    const skuElem = document.getElementById('detail-sku-code');
    if (skuElem) skuElem.textContent = skuCode;

    const priceBoxElem = document.getElementById('detail-price-box');
    if (priceBoxElem) priceBoxElem.textContent = formatRupiah(priceBox);

    const hetElem = document.getElementById('detail-het');
    if (hetElem) hetElem.textContent = formatRupiah(hetPrice);

    const priceUnitElem = document.getElementById('detail-price-unit');
    if (priceUnitElem) priceUnitElem.textContent = `Satuan: ${formatRupiah(priceUnit)}`;

    const komposisiElem = document.getElementById('detail-komposisi');
    if (komposisiElem) komposisiElem.textContent = komposisi;

    const sediaanElem = document.getElementById('detail-sediaan');
    if (sediaanElem) sediaanElem.textContent = sediaan;

    const kemasanElem = document.getElementById('detail-kemasan');
    if (kemasanElem) kemasanElem.textContent = kemasan;

    // Reset qty
    const qtyInput = document.getElementById('detail-qty-input');
    if (qtyInput) qtyInput.value = 1;

    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
}

function tutupModalDetail() {
    const modal = document.getElementById('modal-product-detail');
    if (modal) {
        modal.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
    }
}

function initProductCardClick() {
    const container = document.getElementById('products-container');
    if (!container) return;

    container.addEventListener('click', (e) => {
        // Do not trigger modal if clicked on add to cart or wishlist button
        if (e.target.closest('.add-to-cart-btn') || e.target.closest('.fav-btn')) {
            return;
        }

        const card = e.target.closest('.medicine-card');
        if (card) {
            const medId = card.getAttribute('data-id');
            if (medId) {
                bukaModalDetail(medId);
            }
        }
    });
}

function initProductDetailModal() {
    const modal = document.getElementById('modal-product-detail');
    if (!modal) return;

    const closeBtn = document.getElementById('close-product-detail-btn');
    const closeBtnBottom = document.getElementById('detail-close-btn-bottom');
    const qtyMinus = document.getElementById('detail-qty-minus');
    const qtyPlus = document.getElementById('detail-qty-plus');
    const qtyInput = document.getElementById('detail-qty-input');
    const addToCartBtn = document.getElementById('detail-add-to-cart-btn');

    if (closeBtn) closeBtn.addEventListener('click', tutupModalDetail);
    if (closeBtnBottom) closeBtnBottom.addEventListener('click', tutupModalDetail);

    // Backdrop click to close
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            tutupModalDetail();
        }
    });

    // ESC key to close
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
            tutupModalDetail();
        }
    });

    // Quantity selectors
    if (qtyMinus && qtyInput) {
        qtyMinus.addEventListener('click', () => {
            let val = parseInt(qtyInput.value) || 1;
            if (val > 1) {
                qtyInput.value = val - 1;
            }
        });
    }

    if (qtyPlus && qtyInput) {
        qtyPlus.addEventListener('click', () => {
            let val = parseInt(qtyInput.value) || 1;
            if (val < 999) {
                qtyInput.value = val + 1;
            }
        });
    }

    // Add to cart from modal
    if (addToCartBtn) {
        addToCartBtn.addEventListener('click', () => {
            if (!currentDetailMedicine) return;

            const name = currentDetailMedicine.nama_obat || 'Produk Farmasi';
            const price = parseFloat(currentDetailMedicine.hna_ppn_box || currentDetailMedicine.hnaPpnBox || 0);
            const packaging = currentDetailMedicine.kemasan || 'Box';
            const qty = Math.max(1, parseInt(qtyInput ? qtyInput.value : 1) || 1);

            const existingItem = cartState.find(item => item.name === name);
            if (existingItem) {
                existingItem.qty += qty;
            } else {
                cartState.push({
                    id: Date.now(),
                    name: name,
                    price: price,
                    priceFormatted: formatRupiah(price),
                    packaging: packaging,
                    qty: qty
                });
            }

            updateCartUI();
            showToast(`${qty} Box ${name} ditambahkan ke Keranjang`, 'success');

            const originalHtml = addToCartBtn.innerHTML;
            addToCartBtn.innerHTML = '<i class="fa-solid fa-check"></i> Berhasil Ditambahkan';
            addToCartBtn.classList.replace('bg-primary-600', 'bg-emerald-600');

            setTimeout(() => {
                addToCartBtn.innerHTML = originalHtml;
                addToCartBtn.classList.replace('bg-emerald-600', 'bg-primary-600');
                tutupModalDetail();
            }, 500);
        });
    }
}

// Expose globally
window.bukaModalDetail = bukaModalDetail;
window.tutupModalDetail = tutupModalDetail;

/**
 * 10. Handle Order Verification Confirmation & Automated WhatsApp Checkout
 */
function initOrderVerificationModal() {
    const modal = document.getElementById('modal-order-verification');
    const form = document.getElementById('order-verification-form');
    const closeBtn = document.getElementById('close-verification-modal-btn');
    const cancelBtn = document.getElementById('cancel-verification-btn');
    const submitBtn = document.getElementById('btn-submit-order-verification');

    if (closeBtn) closeBtn.addEventListener('click', closeOrderVerificationModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeOrderVerificationModal);

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeOrderVerificationModal();
        });
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (cartState.length === 0) {
                showToast('Keranjang Anda kosong!', 'error');
                closeOrderVerificationModal();
                return;
            }

            const picName = document.getElementById('order-pic-name')?.value.trim() || '';
            const sipaNumber = document.getElementById('order-sipa-number')?.value.trim() || '';
            const customerName = document.getElementById('order-customer-name')?.value.trim() || 'Apotek Mitra Farmasi B2B';
            const customerPhone = document.getElementById('order-customer-phone')?.value.trim() || '085710226664';

            if (!picName) {
                showToast('Nama Pemesan / Apoteker PIC wajib diisi!', 'error');
                return;
            }

            if (!sipaNumber) {
                showToast('Nomor SIPA / Izin Apotek wajib diisi!', 'error');
                return;
            }

            const originalBtnHtml = submitBtn.innerHTML;
            submitBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> Menyimpan PO & Verifikasi...`;
            submitBtn.disabled = true;

            let orderNo = 'PO-' + Date.now().toString().slice(-6);
            let statusVerifikasi = 'Menunggu Verifikasi';

            // Step 1: Save Order into MySQL Database with 'Menunggu Verifikasi' status
            try {
                const response = await fetch('api/orders.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        customer_name: customerName,
                        nama_pic: picName,
                        no_sipa: sipaNumber,
                        customer_phone: customerPhone,
                        items: cartState
                    })
                });

                if (response.ok) {
                    const json = await response.json();
                    if (json.success && json.data && json.data.order_no) {
                        orderNo = json.data.order_no;
                        if (json.data.status_verifikasi) {
                            statusVerifikasi = json.data.status_verifikasi;
                        }
                    }
                }
            } catch (err) {
                console.warn('Gagal menyimpan ke MySQL API, melanjutkan ke WhatsApp checkout:', err);
            }

            // Step 2: Build Format Surat Pesanan (PO) WhatsApp Text
            let text = `*FORM FORMAT SURAT PESANAN (PO) B2B*\n`;
            text += `*PT. PROMED RAHARJO CLINICAL GATEWAY*\n`;
            text += `*NO. SURAT PESANAN: ${orderNo}*\n`;
            text += `*STATUS: ${statusVerifikasi.toUpperCase()}*\n`;
            text += `--------------------------------------------------\n`;
            text += `*DATA APOTEKER & FASILITAS PEMESAN:*\n`;
            text += `• Apoteker PIC: *${picName}*\n`;
            text += `• No. SIPA / Izin: *${sipaNumber}*\n`;
            text += `• Fasilitas Pemesan: *${customerName}*\n`;
            text += `• Kontak WhatsApp: ${customerPhone}\n`;
            text += `--------------------------------------------------\n`;
            text += `*Detail Barang Order:*\n`;

            let grandTotal = 0;
            cartState.forEach((item, idx) => {
                const subtotal = item.price * item.qty;
                grandTotal += subtotal;
                text += `${idx + 1}. *${item.name}*\n   - Qty: ${item.qty} ${item.packaging}\n   - Subtotal: ${formatRupiah(subtotal)}\n`;
            });

            text += `--------------------------------------------------\n`;
            text += `*Total Pembayaran (HNA + PPN 11%): ${formatRupiah(grandTotal)}*\n\n`;
            text += `_Catatan CDOB: Data pemesanan telah tersimpan di sistem PharmAdmin dengan status 'Menunggu Verifikasi'. Mohon diproses dan diverifikasi oleh tim Apoteker/Sales. Terima kasih._`;

            // Step 3: Redirect to WhatsApp Sales
            const encodedText = encodeURIComponent(text);
            const targetWaNumber = '6285710226664';
            const waUrl = `https://wa.me/${targetWaNumber}?text=${encodedText}`;

            setTimeout(() => {
                submitBtn.innerHTML = originalBtnHtml;
                submitBtn.disabled = false;
                closeOrderVerificationModal();

                // Clear cart state after successful PO submission
                cartState = [];
                updateCartUI();

                showToast(`Pesanan ${orderNo} tersimpan (Menunggu Verifikasi)! Mengalihkan ke WhatsApp...`, 'success');
                window.open(waUrl, '_blank');
            }, 600);
        });
    }
}

/**
 * 10. Update Cart UI & Badges
 */
function updateCartUI() {
    const totalItems = cartState.reduce((sum, item) => sum + item.qty, 0);
    const badges = document.querySelectorAll('.cart-badge');

    badges.forEach(badge => {
        badge.textContent = totalItems;
        if (totalItems > 0) {
            badge.classList.remove('hidden');
            badge.classList.add('animate-ping');
            setTimeout(() => badge.classList.remove('animate-ping'), 500);
        }
    });

    renderCartDrawerItems();
}

function renderCartDrawerItems() {
    const container = document.getElementById('cart-items-container');
    const totalPriceEl = document.getElementById('cart-total-price');

    if (!container || !totalPriceEl) return;

    if (cartState.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12">
                <i class="fa-solid fa-basket-shopping text-4xl text-navy-200 mb-3"></i>
                <p class="text-sm font-semibold text-navy-700">Keranjang Pesanan Kosong</p>
                <p class="text-xs text-navy-400 mt-1">Pilih produk dari katalog untuk ditambahkan ke PO</p>
            </div>
        `;
        totalPriceEl.textContent = 'Rp 0';
        return;
    }

    let html = '';
    let grandTotal = 0;

    cartState.forEach(item => {
        const itemTotal = item.price * item.qty;
        grandTotal += itemTotal;

        html += `
            <div class="bg-navy-50/70 border border-navy-100 rounded-xl p-3 flex items-center justify-between gap-3">
                <div class="flex-1 min-w-0">
                    <h4 class="font-bold text-navy-900 text-xs truncate">${item.name}</h4>
                    <p class="text-[11px] text-navy-500 mt-0.5">${item.priceFormatted} / ${item.packaging}</p>
                    <div class="text-xs font-bold text-primary-700 mt-1">
                        Rp ${itemTotal.toLocaleString('id-ID')}
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <div class="flex items-center border border-navy-200 bg-white rounded-lg overflow-hidden">
                        <button onclick="changeCartQty(${item.id}, -1)" class="w-6 h-6 text-navy-600 hover:bg-navy-100 flex items-center justify-center text-xs font-bold">-</button>
                        <span class="w-6 text-center text-xs font-bold text-navy-900">${item.qty}</span>
                        <button onclick="changeCartQty(${item.id}, 1)" class="w-6 h-6 text-navy-600 hover:bg-navy-100 flex items-center justify-center text-xs font-bold">+</button>
                    </div>
                    <button onclick="removeCartItem(${item.id})" class="text-navy-400 hover:text-red-500 p-1 transition-colors" title="Hapus">
                        <i class="fa-solid fa-trash-can text-xs"></i>
                    </button>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
    totalPriceEl.textContent = `Rp ${grandTotal.toLocaleString('id-ID')}`;
}

window.changeCartQty = function (id, delta) {
    const item = cartState.find(i => i.id === id);
    if (item) {
        item.qty += delta;
        if (item.qty <= 0) {
            removeCartItem(id);
        } else {
            updateCartUI();
        }
    }
};

window.removeCartItem = function (id) {
    cartState = cartState.filter(i => i.id !== id);
    updateCartUI();
    showToast('Produk dihapus dari keranjang', 'info');
};

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-emerald-600' : type === 'error' ? 'bg-red-600' : 'bg-navy-900';
    const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-xmark' : 'fa-circle-info';

    toast.className = `${bgColor} text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 transition-all transform translate-y-4 opacity-0 pointer-events-auto`;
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

/**
 * Generate 83 SKU Fallback Array if database server is offline
 */
function generateFallback83Medicines() {
    const list = [
        { id: 1, sku_code: 'SKU-001', nama_obat: 'ANOXI FC KAPLET', no_bpom: 'DBL2104523101A1', golongan: 'Obat Bebas', kemasan: '3 Strip x 10 Box', komposisi: 'Pureway C (Vit C 300mg) + Citrus Bioflavonoid 26.3mg', sediaan: 'Kaplet Salut Selaput', terapi: 'Vitamin & Mineral', hna_ppn_box: 99900, hna_ppn_unit: 3330, het: 124875 },
        { id: 2, sku_code: 'SKU-002', nama_obat: 'ANOXI PLUS FC KAPLET', no_bpom: 'DBL2104523102A1', golongan: 'Obat Bebas', kemasan: '5 Strip x 6 Box', komposisi: 'Ca Ascorbat 500mg, Vit E, B-Complex, Zinc 22.5mg, Selenium', sediaan: 'Kaplet Salut Selaput Komplet', terapi: 'Vitamin & Mineral', hna_ppn_box: 199800, hna_ppn_unit: 6660, het: 249750 },
        { id: 3, sku_code: 'SKU-003', nama_obat: 'ARMED 15 MG TABLET', no_bpom: 'DKL1804523103A1', golongan: 'Obat Keras', kemasan: '2 Strip x 10 Box', komposisi: 'Meloxicam 15 mg', sediaan: 'NSAID Analgesik & Antiinflamasi', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 177600, hna_ppn_unit: 8880, het: 222000 },
        { id: 4, sku_code: 'SKU-004', nama_obat: 'BIODASIN 300 MG KAPSUL', no_bpom: 'DKL1904523104A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Clindamycin Hydrochloride 300 mg', sediaan: 'Kapsul Antibakteri Linkosamid', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 388500, hna_ppn_unit: 7770, het: 485625 },
        { id: 5, sku_code: 'SKU-005', nama_obat: 'CHEPAMED 800 MG FC KAPLET', no_bpom: 'DKL2004523105A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Piracetam 800 mg', sediaan: 'Nootropik & Neuroprotektif', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 138750, hna_ppn_unit: 2775, het: 173438 },
        { id: 6, sku_code: 'SKU-006', nama_obat: 'DOLATRAM FC TABLET', no_bpom: 'DKL2004523106A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Tramadol HCl 37.5 mg + Paracetamol 325 mg', sediaan: 'Analgesik Kombinasi Moderat-Berat', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 313020, hna_ppn_unit: 10434, het: 391275 },
        { id: 7, sku_code: 'SKU-007', nama_obat: 'DOME 10 MG FC TABLET', no_bpom: 'DKL2104523107A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Domperidone 10 mg', sediaan: 'Antiemetik / Prokinetik Gastrointestinal', terapi: 'Gastrointestinal', hna_ppn_box: 136530, hna_ppn_unit: 4551, het: 170663 },
        { id: 8, sku_code: 'SKU-008', nama_obat: 'EFOMET XR 500 MG KAPLET', no_bpom: 'DKL2104523108A1', golongan: 'Obat Keras', kemasan: '10 Strip x 6 Box', komposisi: 'Metformin XR 500 mg', sediaan: 'Antidiabetes Oral (Extended Release)', terapi: 'Endokrin & Metabolik', hna_ppn_box: 146520, hna_ppn_unit: 2442, het: 183150 },
        { id: 9, sku_code: 'SKU-009', nama_obat: 'EZYGARD FORTE FC KAPLET', no_bpom: 'SD2104523109A1', golongan: 'Suplemen', kemasan: '3 Strip x 10 Box', komposisi: 'Echinacea 250mg, Vit C 250mg, Zinc 2.12mg', sediaan: 'Suplemen Kesehatan & Imunitas', terapi: 'Suplemen Kesehatan', hna_ppn_box: 226440, hna_ppn_unit: 7548, het: 283050 },
        { id: 10, sku_code: 'SKU-010', nama_obat: 'FINEVASK 10 MG TABLET', no_bpom: 'DKL2104523110A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Amlodipine Besylate 10 mg', sediaan: 'Calcium Channel Blocker (Antihipertensi)', terapi: 'Kardiovaskular', hna_ppn_box: 286380, hna_ppn_unit: 9546, het: 357975 },
        { id: 11, sku_code: 'SKU-011', nama_obat: 'AMOXICILLIN 500 MG KAPLET', no_bpom: 'GKL9804511101A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Amoxicillin Trihydrate 500 mg', sediaan: 'Antibiotik Penisilin Broad Spectrum', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 49950, hna_ppn_unit: 500, het: 62438 },
        { id: 12, sku_code: 'SKU-012', nama_obat: 'ASAM MEFENAMAT 500 MG KAPLET', no_bpom: 'GKL9904511202A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Mefenamic Acid 500 mg', sediaan: 'NSAID Analgesik', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 42180, hna_ppn_unit: 422, het: 52725 },
        { id: 13, sku_code: 'SKU-013', nama_obat: 'CANDESARTAN 8 MG TABLET', no_bpom: 'GKL1404511303A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Candesartan Cilexetil 8 mg', sediaan: 'Angiotensin Receptor Blocker', terapi: 'Kardiovaskular', hna_ppn_box: 83250, hna_ppn_unit: 2775, het: 104063 },
        { id: 14, sku_code: 'SKU-014', nama_obat: 'CANDESARTAN 16 MG TABLET', no_bpom: 'GKL1404511304A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Candesartan Cilexetil 16 mg', sediaan: 'Angiotensin Receptor Blocker', terapi: 'Kardiovaskular', hna_ppn_box: 122100, hna_ppn_unit: 4070, het: 152625 },
        { id: 15, sku_code: 'SKU-015', nama_obat: 'CEFIXIME 100 MG KAPSUL', no_bpom: 'GKL1204511405A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Cefixime Trihydrate 100 mg', sediaan: 'Antibiotik Sefalosporin Generasi III', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 105450, hna_ppn_unit: 3515, het: 131813 },
        { id: 16, sku_code: 'SKU-016', nama_obat: 'CEFTRIFAXONE 1 GRAM INJEKSI', no_bpom: 'GKL1304511506A1', golongan: 'Obat Keras', kemasan: '1 Vial / Box', komposisi: 'Ceftriaxone Sodium 1 Gram', sediaan: 'Antibiotik Sefalosporin Injeksi', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 27750, hna_ppn_unit: 27750, het: 34688 },
        { id: 17, sku_code: 'SKU-017', nama_obat: 'CIPROFLOXACIN 500 MG KAPLET', no_bpom: 'GKL0004511607A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Ciprofloxacin HCl 500 mg', sediaan: 'Antibiotik Fluoroquinolone', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 75480, hna_ppn_unit: 755, het: 94350 },
        { id: 18, sku_code: 'SKU-018', nama_obat: 'CLOPIDOGREL 75 MG TABLET', no_bpom: 'GKL1504511708A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Clopidogrel Bisulfate 75 mg', sediaan: 'Antiagregasi Trombosit Antiplatelet', terapi: 'Kardiovaskular', hna_ppn_box: 149850, hna_ppn_unit: 4995, het: 187313 },
        { id: 19, sku_code: 'SKU-019', nama_obat: 'DEXAMETHASONE 0.5 MG TABLET', no_bpom: 'GKL9504511809A1', golongan: 'Obat Keras', kemasan: '20 Strip x 10 Box', komposisi: 'Dexamethasone 0.5 mg', sediaan: 'Kortikosteroid Antiinflamasi', terapi: 'Endokrin & Metabolik', hna_ppn_box: 31080, hna_ppn_unit: 155, het: 38850 },
        { id: 20, sku_code: 'SKU-020', nama_obat: 'GLIMEPIRIDE 2 MG TABLET', no_bpom: 'GKL1004511910A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Glimepiride 2 mg', sediaan: 'Antidiabetes Sulfonilurea', terapi: 'Endokrin & Metabolik', hna_ppn_box: 46620, hna_ppn_unit: 932, het: 58275 },
        { id: 21, sku_code: 'SKU-021', nama_obat: 'GLIMEPIRIDE 3 MG TABLET', no_bpom: 'GKL1004511911A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Glimepiride 3 mg', sediaan: 'Antidiabetes Sulfonilurea', terapi: 'Endokrin & Metabolik', hna_ppn_box: 64380, hna_ppn_unit: 1288, het: 80475 },
        { id: 22, sku_code: 'SKU-022', nama_obat: 'GLIMEPIRIDE 4 MG TABLET', no_bpom: 'GKL1004511912A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Glimepiride 4 mg', sediaan: 'Antidiabetes Sulfonilurea', terapi: 'Endokrin & Metabolik', hna_ppn_box: 79920, hna_ppn_unit: 1598, het: 99900 },
        { id: 23, sku_code: 'SKU-023', nama_obat: 'IBUPROFEN 400 MG TABLET', no_bpom: 'GKL9704512013A1', golongan: 'Obat Bebas', kemasan: '10 Strip x 10 Box', komposisi: 'Ibuprofen 400 mg', sediaan: 'Analgesik Antipiretik NSAID', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 39960, hna_ppn_unit: 400, het: 49950 },
        { id: 24, sku_code: 'SKU-024', nama_obat: 'KETOROLAC 30 MG/ML INJEKSI', no_bpom: 'GKL1604512114A1', golongan: 'Obat Keras', kemasan: '5 Ampul / Box', komposisi: 'Ketorolac Tromethamine 30 mg', sediaan: 'NSAID Injeksi Analgesik Kuat', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 53280, hna_ppn_unit: 10656, het: 66600 },
        { id: 25, sku_code: 'SKU-025', nama_obat: 'LANSOPRAZOLE 30 MG KAPSUL', no_bpom: 'GKL0804512215A1', golongan: 'Obat Keras', kemasan: '2 Strip x 10 Box', komposisi: 'Lansoprazole 30 mg', sediaan: 'Proton Pump Inhibitor (PPI)', terapi: 'Gastrointestinal', hna_ppn_box: 46620, hna_ppn_unit: 2331, het: 58275 },
        { id: 26, sku_code: 'SKU-026', nama_obat: 'LEVOFLOXACIN 500 MG TABLET', no_bpom: 'GKL1104512316A1', golongan: 'Obat Keras', kemasan: '1 Strip x 10 Box', komposisi: 'Levofloxacin 500 mg', sediaan: 'Antibiotik Fluoroquinolone Generasi III', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 72150, hna_ppn_unit: 7215, het: 90188 },
        { id: 27, sku_code: 'SKU-027', nama_obat: 'MELOXICAM 7.5 MG TABLET', no_bpom: 'GKL0604512417A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Meloxicam 7.5 mg', sediaan: 'NSAID Antiinflamasi Artritis', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 68820, hna_ppn_unit: 1376, het: 86025 },
        { id: 28, sku_code: 'SKU-028', nama_obat: 'METFORMIN 500 MG TABLET', no_bpom: 'GKL9904512518A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Metformin HCl 500 mg', sediaan: 'Antidiabetes Biguanid Oral', terapi: 'Endokrin & Metabolik', hna_ppn_box: 32190, hna_ppn_unit: 322, het: 40238 },
        { id: 29, sku_code: 'SKU-029', nama_obat: 'METFORMIN 850 MG TABLET', no_bpom: 'GKL0504512519A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Metformin HCl 850 mg', sediaan: 'Antidiabetes Biguanid Oral', terapi: 'Endokrin & Metabolik', hna_ppn_box: 53280, hna_ppn_unit: 533, het: 66600 },
        { id: 30, sku_code: 'SKU-030', nama_obat: 'METRONIDAZOLE 500 MG TABLET', no_bpom: 'GKL9804512620A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Metronidazole 500 mg', sediaan: 'Antiamuba & Antimikroba Anaerob', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 46620, hna_ppn_unit: 466, het: 58275 },
        { id: 31, sku_code: 'SKU-031', nama_obat: 'OMEPRAZOLE 20 MG KAPSUL', no_bpom: 'GKL0404512721A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Omeprazole 20 mg', sediaan: 'Proton Pump Inhibitor (PPI)', terapi: 'Gastrointestinal', hna_ppn_box: 29970, hna_ppn_unit: 999, het: 37463 },
        { id: 32, sku_code: 'SKU-032', nama_obat: 'ONDANSETRON 4 MG TABLET', no_bpom: 'GKL1304512822A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Ondansetron HCl 4 mg', sediaan: 'Antiemetik Antagonis 5-HT3', terapi: 'Gastrointestinal', hna_ppn_box: 49950, hna_ppn_unit: 1665, het: 62438 },
        { id: 33, sku_code: 'SKU-033', nama_obat: 'ONDANSETRON 8 MG TABLET', no_bpom: 'GKL1304512823A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Ondansetron HCl 8 mg', sediaan: 'Antiemetik Antagonis 5-HT3', terapi: 'Gastrointestinal', hna_ppn_box: 75480, hna_ppn_unit: 2516, het: 94350 },
        { id: 34, sku_code: 'SKU-034', nama_obat: 'PARACETAMOL 500 MG TABLET', no_bpom: 'GKL9604512924A1', golongan: 'Obat Bebas', kemasan: '10 Strip x 10 Box', komposisi: 'Paracetamol 500 mg', sediaan: 'Analgesik & Antipiretik Utama', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 24420, hna_ppn_unit: 244, het: 30525 },
        { id: 35, sku_code: 'SKU-035', nama_obat: 'PIRACETAM 1200 MG TABLET', no_bpom: 'GKL1404513025A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Piracetam 1200 mg', sediaan: 'Nootropik Peningkat Memori', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 183150, hna_ppn_unit: 3663, het: 228938 },
        { id: 36, sku_code: 'SKU-036', nama_obat: 'SIMVASTATIN 10 MG TABLET', no_bpom: 'GKL0204513126A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Simvastatin 10 mg', sediaan: 'HMG-CoA Reductase Inhibitor (Antikolesterol)', terapi: 'Kardiovaskular', hna_ppn_box: 31080, hna_ppn_unit: 622, het: 38850 },
        { id: 37, sku_code: 'SKU-037', nama_obat: 'SIMVASTATIN 20 MG TABLET', no_bpom: 'GKL0204513127A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Simvastatin 20 mg', sediaan: 'HMG-CoA Reductase Inhibitor (Antikolesterol)', terapi: 'Kardiovaskular', hna_ppn_box: 49950, hna_ppn_unit: 999, het: 62438 },
        { id: 38, sku_code: 'SKU-038', nama_obat: 'TELMISARTAN 40 MG TABLET', no_bpom: 'GKL1804513228A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Telmisartan 40 mg', sediaan: 'Angiotensin II Receptor Blocker', terapi: 'Kardiovaskular', hna_ppn_box: 133200, hna_ppn_unit: 4440, het: 166500 },
        { id: 39, sku_code: 'SKU-039', nama_obat: 'TELMISARTAN 80 MG TABLET', no_bpom: 'GKL1804513229A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Telmisartan 80 mg', sediaan: 'Angiotensin II Receptor Blocker', terapi: 'Kardiovaskular', hna_ppn_box: 205350, hna_ppn_unit: 6845, het: 256688 },
        { id: 40, sku_code: 'SKU-040', nama_obat: 'THIAMPHENICOL 500 MG KAPSUL', no_bpom: 'GKL9704513330A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Thiamphenicol 500 mg', sediaan: 'Antibiotik Kloramfenikol Derivative', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 94350, hna_ppn_unit: 944, het: 117938 },
        { id: 41, sku_code: 'SKU-041', nama_obat: 'VITAMIN B COMPLEX TABLET', no_bpom: 'GBL9004513431A1', golongan: 'Obat Bebas', kemasan: '10 Strip x 10 Box', komposisi: 'Vit B1 2mg, Vit B2 2mg, Vit B6 2mg, Niasinamida 20mg', sediaan: 'Multivitamin Neurotropik Bebas', terapi: 'Vitamin & Mineral', hna_ppn_box: 27750, hna_ppn_unit: 278, het: 34688 },
        { id: 42, sku_code: 'SKU-042', nama_obat: 'VITAMIN C 500 MG TABLET', no_bpom: 'GBL9204513532A1', golongan: 'Obat Bebas', kemasan: '10 Strip x 10 Box', komposisi: 'Ascorbic Acid 500 mg', sediaan: 'Vitamin C Imunitas', terapi: 'Vitamin & Mineral', hna_ppn_box: 35520, hna_ppn_unit: 355, het: 44400 },
        { id: 43, sku_code: 'SKU-043', nama_obat: 'ZINC 20 MG DISPERSIBLE TABLET', no_bpom: 'GKL1204513633A1', golongan: 'Obat Bebas', kemasan: '10 Strip x 10 Box', komposisi: 'Zinc Sulfate Monohydrate 20 mg', sediaan: 'Suplemen Diare & Imunitas Anak', terapi: 'Vitamin & Mineral', hna_ppn_box: 42180, hna_ppn_unit: 422, het: 52725 },
        { id: 44, sku_code: 'SKU-044', nama_obat: 'PROMEDEX SYRUP 60 ML', no_bpom: 'DTL1504513734A1', golongan: 'Obat Bebas', kemasan: '1 Botol / Dus', komposisi: 'Dextromethorphan HBr 7.5mg, Guaifenesin 50mg, CTM 1mg', sediaan: 'Sirup Obat Batuk Kombinasi', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 16095, hna_ppn_unit: 16095, het: 20119 },
        { id: 45, sku_code: 'SKU-045', nama_obat: 'PROMETHAZINE EXPECTORANT 100 ML', no_bpom: 'DTL1604513835A1', golongan: 'Obat Bebas', kemasan: '1 Botol / Dus', komposisi: 'Promethazine HCl 5mg, Ipecac Extract, Potassium Guaiacolsulfonate', sediaan: 'Sirup Ekspektoran Antihistamin', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 20535, hna_ppn_unit: 20535, het: 25669 },
        { id: 46, sku_code: 'SKU-046', nama_obat: 'NEOGARD FORTE KAPLET', no_bpom: 'SD2204513936A1', golongan: 'Suplemen', kemasan: '5 Strip x 6 Box', komposisi: 'Vit C 500mg, Vit D3 1000 IU, Zinc 10mg', sediaan: 'Suplemen Imunitas Triple Action', terapi: 'Suplemen Kesehatan', hna_ppn_box: 157620, hna_ppn_unit: 5254, het: 197025 },
        { id: 47, sku_code: 'SKU-047', nama_obat: 'CALCIPROMED TABLET EFFERVESCENT', no_bpom: 'SD2304514037A1', golongan: 'Suplemen', kemasan: '1 Tube x 10 Tablet', komposisi: 'Calcium Carbonate 1000mg, Vit D3 400 IU, Vit C 250mg', sediaan: 'Tablet Effervescent Tulang Kalsium', terapi: 'Suplemen Kesehatan', hna_ppn_box: 42180, hna_ppn_unit: 4218, het: 52725 },
        { id: 48, sku_code: 'SKU-048', nama_obat: 'PROVITBEE KAPLET SALUT', no_bpom: 'SD2304514138A1', golongan: 'Suplemen', kemasan: '3 Strip x 10 Box', komposisi: 'Propolis Extract 250mg, Royal Jelly 50mg, Bee Pollen', sediaan: 'Suplemen Herbal Stamina Bee', terapi: 'Suplemen Kesehatan', hna_ppn_box: 205350, hna_ppn_unit: 6845, het: 256688 },
        { id: 49, sku_code: 'SKU-049', nama_obat: 'BETAHISTINE MESYLATE 6 MG TABLET', no_bpom: 'GKL1404514239A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Betahistine Mesylate 6 mg', sediaan: 'Obat Vertigo & Gangguan Pendengaran', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 38850, hna_ppn_unit: 1295, het: 48563 },
        { id: 50, sku_code: 'SKU-050', nama_obat: 'ALLOPURINOL 100 MG TABLET', no_bpom: 'GKL9704514340A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Allopurinol 100 mg', sediaan: 'Inhibitor Xantin Oksidase (Asam Urat)', terapi: 'Endokrin & Metabolik', hna_ppn_box: 26640, hna_ppn_unit: 266, het: 33300 },
        { id: 51, sku_code: 'SKU-051', nama_obat: 'ALLOPURINOL 300 MG TABLET', no_bpom: 'GKL9704514341A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Allopurinol 300 mg', sediaan: 'Inhibitor Xantin Oksidase (Asam Urat)', terapi: 'Endokrin & Metabolik', hna_ppn_box: 57720, hna_ppn_unit: 577, het: 72150 },
        { id: 52, sku_code: 'SKU-052', nama_obat: 'BISOPROLOL 5 MG TABLET', no_bpom: 'GKL1204514442A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Bisoprolol Fumarate 5 mg', sediaan: 'Beta Blocker Kardioselektif', terapi: 'Kardiovaskular', hna_ppn_box: 46620, hna_ppn_unit: 1554, het: 58275 },
        { id: 53, sku_code: 'SKU-053', nama_obat: 'CETIRIZINE 10 MG TABLET', no_bpom: 'GKL0904514543A1', golongan: 'Obat Bebas', kemasan: '3 Strip x 10 Box', komposisi: 'Cetirizine HCl 10 mg', sediaan: 'Antihistamin Antialergi Generasi II', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 26640, hna_ppn_unit: 888, het: 33300 },
        { id: 54, sku_code: 'SKU-054', nama_obat: 'DOMPERIDONE SYRUP 60 ML', no_bpom: 'GKL1504514644A1', golongan: 'Obat Keras', kemasan: '1 Botol / Dus', komposisi: 'Domperidone 5 mg / 5 mL', sediaan: 'Suspensi Antiemetik Anak', terapi: 'Gastrointestinal', hna_ppn_box: 18315, hna_ppn_unit: 18315, het: 22894 },
        { id: 55, sku_code: 'SKU-055', nama_obat: 'ERYTHROMYCIN 500 MG KAPLET', no_bpom: 'GKL9604514745A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Erythromycin Stearate 500 mg', sediaan: 'Antibiotik Makrolida Systemic', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 160950, hna_ppn_unit: 1610, het: 201188 },
        { id: 56, sku_code: 'SKU-056', nama_obat: 'FUROSEMIDE 40 MG TABLET', no_bpom: 'GKL9504514846A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Furosemide 40 mg', sediaan: 'Diuretik Kuat (Loop Diuretic)', terapi: 'Kardiovaskular', hna_ppn_box: 28860, hna_ppn_unit: 289, het: 36075 },
        { id: 57, sku_code: 'SKU-057', nama_obat: 'GABAPENTIN 300 MG KAPSUL', no_bpom: 'GKL1704514947A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Gabapentin 300 mg', sediaan: 'Antikonvulsan & Nyeri Neuropatik', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 205350, hna_ppn_unit: 6845, het: 256688 },
        { id: 58, sku_code: 'SKU-058', nama_obat: 'HYDROCHLOROTHIAZIDE 25 MG TABLET', no_bpom: 'GKL9004515048A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Hydrochlorothiazide (HCT) 25 mg', sediaan: 'Diuretik Tiazid Antihipertensi', terapi: 'Kardiovaskular', hna_ppn_box: 21090, hna_ppn_unit: 211, het: 26363 },
        { id: 59, sku_code: 'SKU-059', nama_obat: 'ISOSORBIDE DINITRATE 5 MG SUBLINGUAL', no_bpom: 'GKL9304515149A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Isosorbide Dinitrate (ISDN) 5 mg', sediaan: 'Vasodilator Koroner Angina Pektoris', terapi: 'Kardiovaskular', hna_ppn_box: 31080, hna_ppn_unit: 311, het: 38850 },
        { id: 60, sku_code: 'SKU-060', nama_obat: 'KETOCONAZOLE 200 MG TABLET', no_bpom: 'GKL9904515250A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Ketoconazole 200 mg', sediaan: 'Antijamur Azol Sistemik', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 53280, hna_ppn_unit: 1066, het: 66600 },
        { id: 61, sku_code: 'SKU-061', nama_obat: 'LORATADINE 10 MG TABLET', no_bpom: 'GKL0304515351A1', golongan: 'Obat Bebas', kemasan: '5 Strip x 10 Box', komposisi: 'Loratadine 10 mg', sediaan: 'Antihistamin Non-Sedatif', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 28860, hna_ppn_unit: 577, het: 36075 },
        { id: 62, sku_code: 'SKU-062', nama_obat: 'MECOBALAMIN 500 MCG KAPSUL', no_bpom: 'GKL1404515452A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Mecobalamin 500 mcg', sediaan: 'Vitamin B12 Aktif Neuropatik', terapi: 'Vitamin & Mineral', hna_ppn_box: 97680, hna_ppn_unit: 977, het: 122100 },
        { id: 63, sku_code: 'SKU-063', nama_obat: 'NEUROBION FORTE INJEKSI', no_bpom: 'GKL1504515553A1', golongan: 'Obat Keras', kemasan: '5 Ampul / Box', komposisi: 'Vit B1 100mg, Vit B6 100mg, Vit B12 1000mcg', sediaan: 'Vitamin Neurotropik Dosis Tinggi', terapi: 'Vitamin & Mineral', hna_ppn_box: 75480, hna_ppn_unit: 15096, het: 94350 },
        { id: 64, sku_code: 'SKU-064', nama_obat: 'NIFEDIPINE 10 MG TABLET', no_bpom: 'GKL9404515654A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Nifedipine 10 mg', sediaan: 'Calcium Channel Blocker Hipertensi', terapi: 'Kardiovaskular', hna_ppn_box: 35520, hna_ppn_unit: 355, het: 44400 },
        { id: 65, sku_code: 'SKU-065', nama_obat: 'OFLOXACIN 400 MG TABLET', no_bpom: 'GKL0804515755A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Ofloxacin 400 mg', sediaan: 'Antibiotik Fluoroquinolone Sistemik', terapi: 'Antiinfeksi (Sistemik)', hna_ppn_box: 86580, hna_ppn_unit: 1732, het: 108225 },
        { id: 66, sku_code: 'SKU-066', nama_obat: 'PIOGLITAZONE 30 MG TABLET', no_bpom: 'GKL1604515856A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Pioglitazone HCl 30 mg', sediaan: 'Antidiabetes Thiazolidinedione', terapi: 'Endokrin & Metabolik', hna_ppn_box: 127650, hna_ppn_unit: 4255, het: 159563 },
        { id: 67, sku_code: 'SKU-067', nama_obat: 'RAMIPRIL 5 MG TABLET', no_bpom: 'GKL1104515957A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Ramipril 5 mg', sediaan: 'ACE Inhibitor Antihipertensi', terapi: 'Kardiovaskular', hna_ppn_box: 49950, hna_ppn_unit: 1665, het: 62438 },
        { id: 68, sku_code: 'SKU-068', nama_obat: 'SALBUTAMOL 2 MG TABLET', no_bpom: 'GKL9604516058A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Salbutamol Sulfate 2 mg', sediaan: 'Bronkodilator Agonis Beta-2 Asma', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 24420, hna_ppn_unit: 244, het: 30525 },
        { id: 69, sku_code: 'SKU-069', nama_obat: 'SALBUTAMOL 4 MG TABLET', no_bpom: 'GKL9604516059A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Salbutamol Sulfate 4 mg', sediaan: 'Bronkodilator Agonis Beta-2 Asma', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 31080, hna_ppn_unit: 311, het: 38850 },
        { id: 70, sku_code: 'SKU-070', nama_obat: 'SPIRONOLACTONE 25 MG TABLET', no_bpom: 'GKL9704516160A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Spironolactone 25 mg', sediaan: 'Diuretik Hemat Kalium (Aldosterone Antagonist)', terapi: 'Kardiovaskular', hna_ppn_box: 71040, hna_ppn_unit: 710, het: 88800 },
        { id: 71, sku_code: 'SKU-071', nama_obat: 'TRAMADOL 50 MG KAPSUL', no_bpom: 'GKL9904516261A1', golongan: 'Obat Keras', kemasan: '5 Strip x 10 Box', komposisi: 'Tramadol HCl 50 mg', sediaan: 'Analgesik Opioid Sentral', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 72150, hna_ppn_unit: 1443, het: 90188 },
        { id: 72, sku_code: 'SKU-072', nama_obat: 'VALSARTAN 80 MG TABLET', no_bpom: 'GKL1504516362A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Valsartan 80 mg', sediaan: 'Angiotensin Receptor Blocker ARB', terapi: 'Kardiovaskular', hna_ppn_box: 149850, hna_ppn_unit: 4995, het: 187313 },
        { id: 73, sku_code: 'SKU-073', nama_obat: 'VALSARTAN 160 MG TABLET', no_bpom: 'GKL1504516363A1', golongan: 'Obat Keras', kemasan: '3 Strip x 10 Box', komposisi: 'Valsartan 160 mg', sediaan: 'Angiotensin Receptor Blocker ARB', terapi: 'Kardiovaskular', hna_ppn_box: 219780, hna_ppn_unit: 7326, het: 274725 },
        { id: 74, sku_code: 'SKU-074', nama_obat: 'VITAMIN E 100 IU KAPSUL', no_bpom: 'GBL9504516464A1', golongan: 'Obat Bebas', kemasan: '3 Strip x 10 Box', komposisi: 'd-alpha Tocopherol 100 IU', sediaan: 'Antioksidan Kulit & Imunitas', terapi: 'Vitamin & Mineral', hna_ppn_box: 46620, hna_ppn_unit: 1554, het: 58275 },
        { id: 75, sku_code: 'SKU-075', nama_obat: 'VITAMIN E 400 IU KAPSUL', no_bpom: 'GBL9504516465A1', golongan: 'Obat Bebas', kemasan: '3 Strip x 10 Box', komposisi: 'd-alpha Tocopherol 400 IU', sediaan: 'Antioksidan Kulit & Imunitas Dosis Tinggi', terapi: 'Vitamin & Mineral', hna_ppn_box: 94350, hna_ppn_unit: 3145, het: 117938 },
        { id: 76, sku_code: 'SKU-076', nama_obat: 'RANITIDINE 150 MG TABLET', no_bpom: 'GKL9804516566A1', golongan: 'Obat Keras', kemasan: '10 Strip x 10 Box', komposisi: 'Ranitidine HCl 150 mg', sediaan: 'H2 Receptor Antagonist Lambung', terapi: 'Gastrointestinal', hna_ppn_box: 35520, hna_ppn_unit: 355, het: 44400 },
        { id: 77, sku_code: 'SKU-077', nama_obat: 'SUCRALFATE SUSPENSI 100 ML', no_bpom: 'GKL1304516667A1', golongan: 'Obat Keras', kemasan: '1 Botol / Dus', komposisi: 'Sucralfate 500 mg / 5 mL', sediaan: 'Pelindung Mukosa Lambung / Gastritis', terapi: 'Gastrointestinal', hna_ppn_box: 26640, hna_ppn_unit: 26640, het: 33300 },
        { id: 78, sku_code: 'SKU-078', nama_obat: 'ANTASIDA DOEN TABLET KUNYAH', no_bpom: 'GBL9004516768A1', golongan: 'Obat Bebas', kemasan: '10 Strip x 10 Box', komposisi: 'Aluminium Hydroxide 200mg, Magnesium Hydroxide 200mg', sediaan: 'Tablet Kunyah Maag & Asam Lambung', terapi: 'Gastrointestinal', hna_ppn_box: 19980, hna_ppn_unit: 200, het: 24975 },
        { id: 79, sku_code: 'SKU-079', nama_obat: 'OBAT BATUK HITAM (OBH) PROMED 100 ML', no_bpom: 'DBL9104516869A1', golongan: 'Obat Bebas', kemasan: '1 Botol / Dus', komposisi: 'Succus Liquiritiae 160mg, Ammonium Chloride 100mg', sediaan: 'Sirup OBH Dahak Batuk', terapi: 'Sistem Syaraf Pusat', hna_ppn_box: 13320, hna_ppn_unit: 13320, het: 16650 },
        { id: 80, sku_code: 'SKU-080', nama_obat: 'CURCOMA FORTE SYRUP 120 ML', no_bpom: 'SD2104516970A1', golongan: 'Suplemen', kemasan: '1 Botol / Dus', komposisi: 'Curcuma Xanthorrhiza 95%, Multivitamin Anak', sediaan: 'Suplemen Nafsu Makan & Liver', terapi: 'Suplemen Kesehatan', hna_ppn_box: 24975, hna_ppn_unit: 24975, het: 31219 },
        { id: 81, sku_code: 'SKU-081', nama_obat: 'MULTIVITAMIN EMULSION WITH COD LIVER 200 ML', no_bpom: 'SD2204517071A1', golongan: 'Suplemen', kemasan: '1 Botol / Dus', komposisi: 'Cod Liver Oil 1500mg, Vit A, Vit D, Calcium', sediaan: 'Emulsi Minyak Ikan Kod Pertumbuhan', terapi: 'Suplemen Kesehatan', hna_ppn_box: 49950, hna_ppn_unit: 49950, het: 62438 },
        { id: 82, sku_code: 'SKU-082', nama_obat: 'GLUCOSAMINE 500 MG KAPLET', no_bpom: 'SD2004517172A1', golongan: 'Suplemen', kemasan: '5 Strip x 6 Box', komposisi: 'Glucosamine HCl 500mg, Chondroitin 400mg', sediaan: 'Suplemen Sendi & Pengapuran', terapi: 'Suplemen Kesehatan', hna_ppn_box: 183150, hna_ppn_unit: 6105, het: 228938 },
        { id: 83, sku_code: 'SKU-083', nama_obat: 'SPIRULINA 500 MG KAPSUL HERBAL', no_bpom: 'TR2304517273A1', golongan: 'Suplemen', kemasan: '1 Botol x 60 Kapsul', komposisi: 'Spirulina Plantensis Extract 500 mg', sediaan: 'Suplemen Herbal Antioksidan Superfood', terapi: 'Suplemen Kesehatan', hna_ppn_box: 83250, hna_ppn_unit: 1388, het: 104063 }
    ];
    return list;
}
