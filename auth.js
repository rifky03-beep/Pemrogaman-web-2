/**
 * PharmAdmin - Authentication & Access Control System
 * Integrated with PHP PDO MySQL (api/auth.php)
 * - Native Bcrypt Verification (password_verify)
 * - Real Account Registration (Super Admin & Sales Admin)
 * - Session Persistence & Route Guard
 * PT. Promed Raharjo B2B Clinical Gateway
 */

(function () {
    const AUTH_STORAGE_KEY = 'pharmadmin_auth_session';

    /**
     * Get Current Logged-in Admin from localStorage
     */
    function getCurrentAdminUser() {
        try {
            const dataStr = localStorage.getItem(AUTH_STORAGE_KEY);
            if (!dataStr) return null;
            const data = JSON.parse(dataStr);
            if (data && data.isLoggedIn && data.username) {
                return data;
            }
            return null;
        } catch (e) {
            console.error('Failed to parse auth session:', e);
            return null;
        }
    }

    /**
     * Check if an Admin is Logged In
     */
    function isAdminLoggedIn() {
        const user = getCurrentAdminUser();
        return user !== null;
    }

    /**
     * Authenticate Admin via Backend API (api/auth.php)
     */
    async function loginAdmin(usernameOrEmail, password) {
        const cleanInput = (usernameOrEmail || '').trim();

        try {
            const response = await fetch('api/auth.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'login',
                    username_or_email: cleanInput,
                    password: password
                })
            });

            const json = await response.json();

            if (response.ok && json.success) {
                const u = json.user || json.data;
                const isSuper = (u.role === 'superadmin' || u.role === 'master_admin');
                const sessionData = {
                    isLoggedIn: true,
                    id_user: u.id_user,
                    username: u.username,
                    email: u.email,
                    name: u.nama_lengkap || u.name,
                    role: isSuper ? 'Super Admin / APJ' : 'Admin Sales Operations',
                    rawRole: u.role,
                    badge: isSuper ? 'Super Admin' : 'Admin Sales',
                    loginTime: new Date().toISOString()
                };
                localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
                return { success: true, user: sessionData };
            } else {
                return { success: false, message: json.message || 'Username atau password salah' };
            }
        } catch (e) {
            console.error('API Auth request failed:', e);
            return { success: false, message: 'Tidak dapat terhubung ke server database MySQL. Pastikan Apache & MySQL di XAMPP aktif.' };
        }
    }

    /**
     * Register New Admin Account via Backend API (api/auth.php)
     */
    async function registerAdmin(payload) {
        try {
            const response = await fetch('api/auth.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'register',
                    nama_lengkap: payload.nama_lengkap,
                    username: payload.username,
                    email: payload.email,
                    password: payload.password,
                    role: payload.role || 'salesadmin'
                })
            });

            const json = await response.json();

            if (response.ok && json.success) {
                const u = json.data || json.user;
                const isSuper = (u.role === 'superadmin' || u.role === 'master_admin');
                const sessionData = {
                    isLoggedIn: true,
                    id_user: u.id_user,
                    username: u.username,
                    email: u.email,
                    name: u.nama_lengkap,
                    role: isSuper ? 'Super Admin / APJ' : 'Admin Sales Operations',
                    rawRole: u.role,
                    badge: isSuper ? 'Super Admin' : 'Admin Sales',
                    loginTime: new Date().toISOString()
                };
                localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
                return { success: true, user: sessionData, message: json.message };
            } else {
                return { success: false, message: json.message || 'Gagal mendaftarkan akun admin baru.' };
            }
        } catch (e) {
            console.error('API Register request failed:', e);
            return { success: false, message: 'Koneksi ke backend API terputus. Pastikan server Apache & MySQL aktif.' };
        }
    }

    /**
     * Sign Out Admin
     */
    async function logoutAdmin() {
        try {
            await fetch('api/auth.php?action=logout', { method: 'POST' });
        } catch (e) {
            // Ignore offline fetch
        }

        localStorage.removeItem(AUTH_STORAGE_KEY);
        if (typeof showToast === 'function') {
            showToast('Sesi Admin telah diakhiri.', 'info');
        }

        if (window.location.pathname.includes('admin_dashboard.html') || window.location.pathname.includes('sales_dashboard.html')) {
            window.location.href = 'index.html';
        } else {
            updateAuthHeaderUI();
        }
    }

    /**
     * Inject Real Authentication & Registration Modal
     */
    function injectLoginModal() {
        if (document.getElementById('modal-admin-login')) return;

        const modalHtml = `
        <div id="modal-admin-login" class="fixed inset-0 bg-navy-950/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 hidden transition-all duration-300">
            <div class="bg-white rounded-3xl shadow-2xl border border-navy-100 w-full max-w-md overflow-hidden transform scale-95 transition-transform duration-300 relative">
                
                <!-- Top Accent Line -->
                <div class="h-2 bg-gradient-to-r from-primary-600 via-accent-500 to-primary-800"></div>

                <!-- ========================================== -->
                <!-- VIEW 1: LOGIN FORM                         -->
                <!-- ========================================== -->
                <div id="auth-view-login">
                    <!-- Header -->
                    <div class="p-6 bg-gradient-to-b from-navy-950 to-navy-900 text-white relative">
                        <button type="button" class="auth-close-btn absolute top-4 right-4 text-navy-400 hover:text-white w-8 h-8 rounded-full flex items-center justify-center bg-navy-800/50 hover:bg-navy-800 transition-colors">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                        
                        <div class="flex items-center gap-3 mb-2">
                            <div class="w-12 h-12 rounded-2xl bg-primary-600/30 border border-primary-400/30 text-primary-400 flex items-center justify-center text-xl shadow-inner">
                                <i class="fa-solid fa-shield-halved"></i>
                            </div>
                            <div>
                                <span class="text-[10px] text-primary-300 font-bold uppercase tracking-widest block">Restricted Access</span>
                                <h3 class="text-xl font-bold tracking-tight text-white">Login Admin Sales</h3>
                            </div>
                        </div>
                        <p class="text-xs text-navy-300 leading-relaxed font-light">
                            Halaman <strong>Kelola Data Obat</strong> memerlukan otentikasi akun Sales Admin / Apoteker Supervisor.
                        </p>
                    </div>

                    <!-- Form Area -->
                    <form id="auth-login-form" class="p-6 space-y-4 bg-white">
                        <div id="auth-error-box" class="hidden bg-red-50 border border-red-200 text-red-700 text-xs font-medium p-3 rounded-xl flex items-center gap-2">
                            <i class="fa-solid fa-triangle-exclamation text-red-500 shrink-0"></i>
                            <span id="auth-error-msg">Username atau password salah!</span>
                        </div>

                        <div>
                            <label class="block text-xs font-bold text-navy-700 uppercase tracking-wider mb-1.5">
                                <i class="fa-solid fa-user text-primary-600 mr-1"></i> Username / Email Admin *
                            </label>
                            <input type="text" id="auth-input-username" required placeholder="Masukkan username atau email admin"
                                class="w-full border border-navy-200 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 focus:outline-none text-navy-900 bg-navy-50/50 font-medium transition-all">
                        </div>

                        <div>
                            <label class="block text-xs font-bold text-navy-700 uppercase tracking-wider mb-1.5">
                                <i class="fa-solid fa-lock text-primary-600 mr-1"></i> Password *
                            </label>
                            <div class="relative">
                                <input type="password" id="auth-input-password" required placeholder="Masukkan password Anda"
                                    class="w-full border border-navy-200 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 focus:outline-none text-navy-900 bg-navy-50/50 font-medium transition-all pr-10">
                                <button type="button" id="auth-toggle-pwd" class="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-700 text-xs p-1">
                                    <i class="fa-solid fa-eye"></i>
                                </button>
                            </div>
                        </div>

                        <!-- Submit & Cancel Buttons -->
                        <div class="pt-2 flex items-center gap-3">
                            <button type="button" class="auth-cancel-btn w-1/3 py-2.5 border border-navy-200 text-navy-700 hover:bg-navy-50 rounded-xl text-xs font-semibold transition-all">
                                Batal
                            </button>
                            <button type="submit" id="auth-submit-btn" class="w-2/3 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold shadow-md shadow-primary-600/30 transition-all active:scale-[0.98] flex items-center justify-center gap-2">
                                <i class="fa-solid fa-right-to-bracket"></i> Masuk Ke Data Obat
                            </button>
                        </div>

                        <!-- Switch to Register Link -->
                        <div class="pt-3 border-t border-navy-100 text-center"style="display: none !important;">
                            <p class="text-xs text-navy-500">
                                Belum memiliki akun admin?
                                <button type="button" id="btn-show-register" class="text-primary-600 hover:text-primary-800 font-bold ml-1 hover:underline focus:outline-none" style="display: none !important;">
                                    Daftar / Buat Akun Baru &rarr;
                                </button>
                            </p>
                        </div>
                    </form>
                </div>

                <!-- ========================================== -->
                <!-- VIEW 2: REGISTER FORM (BUAT AKUN BARU)     -->
                <!-- ========================================== -->
                <div id="auth-view-register" style="display: none !important; "class="hidden">
                    <!-- Header -->
                    <div class="p-6 bg-gradient-to-b from-navy-950 to-navy-900 text-white relative">
                        <button type="button" class="auth-close-btn absolute top-4 right-4 text-navy-400 hover:text-white w-8 h-8 rounded-full flex items-center justify-center bg-navy-800/50 hover:bg-navy-800 transition-colors">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                        
                        <div class="flex items-center gap-3 mb-2">
                            <div class="w-12 h-12 rounded-2xl bg-emerald-600/30 border border-emerald-400/30 text-emerald-400 flex items-center justify-center text-xl shadow-inner">
                                <i class="fa-solid fa-user-plus"></i>
                            </div>
                            <div>
                                <span class="text-[10px] text-emerald-300 font-bold uppercase tracking-widest block">Registrasi Baru</span>
                                <h3 class="text-xl font-bold tracking-tight text-white">Buat Akun Admin</h3>
                            </div>
                        </div>
                        <p class="text-xs text-navy-300 leading-relaxed font-light">
                            Daftarkan akun resmi staf Sales Admin atau Apoteker Penanggung Jawab baru.
                        </p>
                    </div>

                    <!-- Register Form -->
                    <form id="auth-register-form" class="p-6 space-y-3.5 bg-white">
                        <div id="reg-error-box" class="hidden bg-red-50 border border-red-200 text-red-700 text-xs font-medium p-3 rounded-xl flex items-center gap-2">
                            <i class="fa-solid fa-triangle-exclamation text-red-500 shrink-0"></i>
                            <span id="reg-error-msg">Pendaftaran gagal.</span>
                        </div>

                        <div>
                            <label class="block text-xs font-bold text-navy-700 uppercase tracking-wider mb-1">
                                Nama Lengkap & Gelar *
                            </label>
                            <input type="text" id="reg-input-fullname" required placeholder="Contoh: apt. Sarah Ramadhani, S.Farm."
                                class="w-full border border-navy-200 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 focus:outline-none text-navy-900 bg-navy-50/50 font-medium transition-all">
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label class="block text-xs font-bold text-navy-700 uppercase tracking-wider mb-1">
                                    Username *
                                </label>
                                <input type="text" id="reg-input-username" required placeholder="sarah_admin"
                                    class="w-full border border-navy-200 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 focus:outline-none text-navy-900 bg-navy-50/50 font-medium transition-all">
                            </div>
                            <div>
                                <label class="block text-xs font-bold text-navy-700 uppercase tracking-wider mb-1">
                                    Role Akses *
                                </label>
                                <select id="reg-input-role" class="w-full border border-navy-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:outline-none text-navy-900 bg-white font-medium">
                                    <option value="salesadmin">Sales Admin</option>
                                    <option value="superadmin">Super Admin / APJ</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label class="block text-xs font-bold text-navy-700 uppercase tracking-wider mb-1">
                                Email Resmi *
                            </label>
                            <input type="email" id="reg-input-email" required placeholder="sarah@promedraharjo.co.id"
                                class="w-full border border-navy-200 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 focus:outline-none text-navy-900 bg-navy-50/50 font-medium transition-all">
                        </div>

                        <div>
                            <label class="block text-xs font-bold text-navy-700 uppercase tracking-wider mb-1">
                                Password Akun *
                            </label>
                            <input type="password" id="reg-input-password" required minlength="5" placeholder="Minimal 5 karakter"
                                class="w-full border border-navy-200 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 focus:outline-none text-navy-900 bg-navy-50/50 font-medium transition-all">
                        </div>

                        <!-- Buttons -->
                        <div class="pt-2 flex items-center gap-3">
                            <button type="button" id="btn-show-login" class="w-1/3 py-2.5 border border-navy-200 text-navy-700 hover:bg-navy-50 rounded-xl text-xs font-semibold transition-all">
                                &larr; Masuk
                            </button>
                            <button type="submit" id="reg-submit-btn" class="w-2/3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/30 transition-all active:scale-[0.98] flex items-center justify-center gap-2">
                                <i class="fa-solid fa-user-check"></i> Daftar & Masuk
                            </button>
                        </div>
                    </form>
                </div>

                <!-- Modal Security Footer -->
                <div class="px-6 py-2.5 bg-navy-50 border-t border-navy-100 text-center text-[10px] text-navy-400">
                    <i class="fa-solid fa-shield-halved text-emerald-500 mr-1"></i> Terenkripsi Bcrypt (MySQL PDO) & Verified CDOB System v3.4
                </div>
            </div>
        </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        attachModalEvents();
    }

    let targetRedirectUrl = null;

    /**
     * Attach Event Listeners to Injected Modals
     */
    function attachModalEvents() {
        const modal = document.getElementById('modal-admin-login');
        const loginForm = document.getElementById('auth-login-form');
        const regForm = document.getElementById('auth-register-form');
        const viewLogin = document.getElementById('auth-view-login');
        const viewRegister = document.getElementById('auth-view-register');
        const togglePwdBtn = document.getElementById('auth-toggle-pwd');

        const btnShowRegister = document.getElementById('btn-show-register');
        const btnShowLogin = document.getElementById('btn-show-login');

        function closeModal() {
            if (modal) modal.classList.add('hidden');
            if (window.location.pathname.includes('admin_dashboard.html') && !isAdminLoggedIn()) {
                window.location.href = 'index.html';
            }
        }

        document.querySelectorAll('.auth-close-btn, .auth-cancel-btn').forEach(btn => {
            btn.addEventListener('click', closeModal);
        });

        // Switch between Login and Register views
        if (btnShowRegister && viewLogin && viewRegister) {
            btnShowRegister.addEventListener('click', () => {
                viewLogin.classList.add('hidden');
                viewRegister.classList.remove('hidden');
                document.getElementById('reg-error-box')?.classList.add('hidden');
            });
        }

        if (btnShowLogin && viewLogin && viewRegister) {
            btnShowLogin.addEventListener('click', () => {
                viewRegister.classList.add('hidden');
                viewLogin.classList.remove('hidden');
                document.getElementById('auth-error-box')?.classList.add('hidden');
            });
        }

        // Toggle Password Visibility
        if (togglePwdBtn) {
            togglePwdBtn.addEventListener('click', () => {
                const pwdInput = document.getElementById('auth-input-password');
                const icon = togglePwdBtn.querySelector('i');
                if (pwdInput.type === 'password') {
                    pwdInput.type = 'text';
                    icon.className = 'fa-solid fa-eye-slash';
                } else {
                    pwdInput.type = 'password';
                    icon.className = 'fa-solid fa-eye';
                }
            });
        }

        // --- Handle Login Form Submit ---
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const username = document.getElementById('auth-input-username').value;
                const password = document.getElementById('auth-input-password').value;
                const errorBox = document.getElementById('auth-error-box');
                const errorMsg = document.getElementById('auth-error-msg');
                const submitBtn = document.getElementById('auth-submit-btn');

                const originalBtnHtml = submitBtn.innerHTML;
                submitBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin mr-1"></i> Memverifikasi...`;
                submitBtn.disabled = true;

                const result = await loginAdmin(username, password);
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnHtml;

                if (result.success) {
                    if (errorBox) errorBox.classList.add('hidden');
                    modal.classList.add('hidden');

                    if (typeof showToast === 'function') {
                        showToast(`Selamat Datang, ${result.user.name}! Akses Admin Diberikan.`, 'success');
                    }

                    updateAuthHeaderUI();

                    if (targetRedirectUrl) {
                        const destination = targetRedirectUrl;
                        targetRedirectUrl = null;
                        window.location.href = destination;
                    } else if (window.location.pathname.includes('admin_dashboard.html')) {
                        window.location.reload();
                    } else {
                        window.location.href = 'admin_dashboard.html';
                    }
                } else {
                    if (errorBox && errorMsg) {
                        errorMsg.innerText = result.message || 'Username atau password salah';
                        errorBox.classList.remove('hidden');
                    }
                }
            });
        }

        // --- Handle Register Form Submit ---
        if (regForm) {
            regForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const fullname = document.getElementById('reg-input-fullname').value.trim();
                const username = document.getElementById('reg-input-username').value.trim();
                const email = document.getElementById('reg-input-email').value.trim();
                const password = document.getElementById('reg-input-password').value;
                const role = document.getElementById('reg-input-role').value;
                const errorBox = document.getElementById('reg-error-box');
                const errorMsg = document.getElementById('reg-error-msg');
                const submitBtn = document.getElementById('reg-submit-btn');

                const originalBtnHtml = submitBtn.innerHTML;
                submitBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin mr-1"></i> Mendaftarkan...`;
                submitBtn.disabled = true;

                const result = await registerAdmin({
                    nama_lengkap: fullname,
                    username: username,
                    email: email,
                    password: password,
                    role: role
                });

                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnHtml;

                if (result.success) {
                    if (errorBox) errorBox.classList.add('hidden');
                    modal.classList.add('hidden');

                    if (typeof showToast === 'function') {
                        showToast(`Akun admin ${result.user.name} berhasil dibuat!`, 'success');
                    }

                    updateAuthHeaderUI();

                    if (targetRedirectUrl) {
                        const dest = targetRedirectUrl;
                        targetRedirectUrl = null;
                        window.location.href = dest;
                    } else if (window.location.pathname.includes('admin_dashboard.html')) {
                        window.location.reload();
                    } else {
                        window.location.href = 'admin_dashboard.html';
                    }
                } else {
                    if (errorBox && errorMsg) {
                        errorMsg.innerText = result.message || 'Gagal mendaftar.';
                        errorBox.classList.remove('hidden');
                    }
                }
            });
        }
    }

    /**
     * Open Login Modal Programmatically
     */
    function openAdminLoginModal(redirectUrl = null) {
        injectLoginModal();
        targetRedirectUrl = redirectUrl;
        const modal = document.getElementById('modal-admin-login');
        const viewLogin = document.getElementById('auth-view-login');
        const viewRegister = document.getElementById('auth-view-register');
        const errorBox = document.getElementById('auth-error-box');

        if (viewLogin) viewLogin.classList.remove('hidden');
        if (viewRegister) viewRegister.classList.add('hidden');
        if (errorBox) errorBox.classList.add('hidden');
        if (modal) modal.classList.remove('hidden');
    }

    /**
     * Intercept Links Protected by Admin / Sales Auth
     */
    function interceptAdminLinks() {
        document.addEventListener('click', (e) => {
            const link = e.target.closest('a[href="admin_dashboard.html"], a[href="sales_dashboard.html"], [data-auth-required="admin"]');
            if (link) {
                if (!isAdminLoggedIn()) {
                    e.preventDefault();
                    e.stopPropagation();
                    const targetUrl = link.getAttribute('href') || 'sales_dashboard.html';
                    openAdminLoginModal(targetUrl);
                }
            }
        });
    }

    /**
     * Guard Admin Dashboard from Direct Unauthenticated Access
     */
    function guardAdminPage() {
        if (window.location.pathname.includes('admin_dashboard.html')) {
            if (!isAdminLoggedIn()) {
                openAdminLoginModal();
            }
        }
    }

    /**
     * Update User Info in Header / Navigation UI
     */
    function updateAuthHeaderUI() {
        const user = getCurrentAdminUser();

        const userDisplayElems = document.querySelectorAll('.auth-user-name');
        userDisplayElems.forEach(el => {
            el.innerText = user ? user.name : 'Tamu / Visitor';
        });

        const roleDisplayElems = document.querySelectorAll('.auth-user-role');
        roleDisplayElems.forEach(el => {
            el.innerText = user ? user.role : 'Belum Login Admin';
        });

        const initialsDisplayElems = document.querySelectorAll('.auth-user-initials');
        initialsDisplayElems.forEach(el => {
            if (user && user.name) {
                const parts = user.name.replace(/apt\.|S\.Farm\.|dr\.|M\.Farm\./gi, '').trim().split(/\s+/);
                const initials = parts.slice(0, 2).map(p => p[0]).join('').toUpperCase() || 'AD';
                el.innerText = initials;
            } else {
                el.innerText = 'TM';
            }
        });

        const logoutBtns = document.querySelectorAll('.auth-logout-btn');
        logoutBtns.forEach(btn => {
            btn.style.cursor = 'pointer';
            btn.onclick = (e) => {
                e.preventDefault();
                logoutAdmin();
            };
        });
    }

    // Export to global window object
    window.PharmAuth = {
        getCurrentUser: getCurrentAdminUser,
        isLoggedIn: isAdminLoggedIn,
        login: loginAdmin,
        register: registerAdmin,
        logout: logoutAdmin,
        openLoginModal: openAdminLoginModal,
        updateUI: updateAuthHeaderUI
    };

    document.addEventListener('DOMContentLoaded', () => {
        injectLoginModal();
        interceptAdminLinks();
        guardAdminPage();
        updateAuthHeaderUI();
    });
})();
