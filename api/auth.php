<?php
/**
 * PharmAdmin - Authentication & Admin User Management API
 * Features:
 * - Native Bcrypt Hashing & Verification (password_verify, PASSWORD_BCRYPT)
 * - PHP Session Integration ($_SESSION['admin_logged_in'])
 * - Account Registration / Creation with Duplication Validation
 * - Check Session & Logout Handlers
 * PT. Promed Raharjo
 */

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$pdo = getDbConnection();

/**
 * Auto-migration: ensure users table schema matches requirements
 */
function ensureUsersTableSchema($pdo) {
    if (!$pdo) return;
    try {
        $cols = $pdo->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_COLUMN);
        if (in_array('id', $cols) && !in_array('id_user', $cols)) {
            $pdo->exec("ALTER TABLE users CHANGE COLUMN id id_user INT(11) NOT NULL AUTO_INCREMENT");
        }
        // Ensure role column accepts 'superadmin' and 'salesadmin'
        $pdo->exec("ALTER TABLE users MODIFY COLUMN role ENUM('superadmin', 'salesadmin', 'master_admin', 'sales_admin') NOT NULL DEFAULT 'salesadmin'");
    } catch (Exception $e) {
        // Continue silently if table not yet created
    }
}

$input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
$action = $input['action'] ?? $_GET['action'] ?? '';

function performSessionLogout() {
    $_SESSION = [];
    if (ini_get("session.use_cookies")) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000,
            $params["path"], $params["domain"],
            $params["secure"], $params["httponly"]
        );
    }
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
}

// ----------------------------------------------------------------------------
// 1. GET: Check Session or Logout
// ----------------------------------------------------------------------------
if ($method === 'GET') {
    if ($action === 'logout') {
        performSessionLogout();
        sendJsonResponse(200, ['logged_in' => false], 'Logout berhasil.');
    }

    // Default GET / action=check_session: Check current active session
    if (!empty($_SESSION['admin_logged_in']) && $_SESSION['admin_logged_in'] === true) {
        $userData = [
            'id_user' => $_SESSION['id_user'] ?? 1,
            'username' => $_SESSION['username'] ?? '',
            'email' => $_SESSION['email'] ?? '',
            'nama_lengkap' => $_SESSION['nama_lengkap'] ?? '',
            'role' => $_SESSION['role'] ?? 'salesadmin',
            'role_label' => ($_SESSION['role'] === 'superadmin' || $_SESSION['role'] === 'master_admin') ? 'Super Admin / APJ' : 'Admin Sales Operations'
        ];
        sendJsonResponse(200, ['logged_in' => true, 'user' => $userData], 'Sesi admin aktif.');
    } else {
        sendJsonResponse(200, ['logged_in' => false, 'user' => null], 'Belum ada sesi admin aktif.');
    }
}

// ----------------------------------------------------------------------------
// 2. POST: Register, Logout, or Login
// ----------------------------------------------------------------------------
if ($method === 'POST') {

    // --- A. ACTION: LOGOUT ---
    if ($action === 'logout') {
        performSessionLogout();
        sendJsonResponse(200, ['logged_in' => false], 'Sesi admin berhasil diakhiri (Logout).');
    }

    // --- B. ACTION: REGISTER ADMIN BARU ---
    if ($action === 'register') {
        if (!$pdo) {
            sendJsonResponse(500, [], 'Koneksi database MySQL tidak tersedia untuk registrasi.');
        }

        ensureUsersTableSchema($pdo);

        $nama_lengkap = trim($input['nama_lengkap'] ?? '');
        $username = strtolower(trim($input['username'] ?? ''));
        $email = strtolower(trim($input['email'] ?? ''));
        $password = trim($input['password'] ?? '');
        $rawRole = strtolower(trim($input['role'] ?? 'salesadmin'));
        $role = ($rawRole === 'superadmin' || $rawRole === 'master_admin') ? 'superadmin' : 'salesadmin';

        // Validations
        if (empty($nama_lengkap) || empty($username) || empty($email) || empty($password)) {
            sendJsonResponse(400, [], 'Semua field wajib diisi: Nama Lengkap, Username, Email, dan Password.');
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJsonResponse(400, [], 'Format alamat email tidak valid.');
        }

        if (strlen($username) < 3) {
            sendJsonResponse(400, [], 'Username minimal terdiri dari 3 karakter.');
        }

        if (strlen($password) < 5) {
            sendJsonResponse(400, [], 'Password minimal terdiri dari 5 karakter demi keamanan akun.');
        }

        // Check for duplicate username or email
        $checkStmt = $pdo->prepare("SELECT id_user, username, email FROM users WHERE username = :u OR email = :e LIMIT 1");
        $checkStmt->execute(['u' => $username, 'e' => $email]);
        $existing = $checkStmt->fetch();

        if ($existing) {
            if ($existing['username'] === $username) {
                sendJsonResponse(400, [], 'Username sudah digunakan. Silakan pilih username lain.');
            }
            if ($existing['email'] === $email) {
                sendJsonResponse(400, [], 'Email sudah terdaftar. Silakan gunakan email lain.');
            }
        }

        // Hash password with native Bcrypt
        $hashedPassword = password_hash($password, PASSWORD_BCRYPT);

        try {
            $insertStmt = $pdo->prepare("INSERT INTO users (username, email, password, nama_lengkap, role) VALUES (:u, :e, :p, :nl, :r)");
            $insertStmt->execute([
                'u' => $username,
                'e' => $email,
                'p' => $hashedPassword,
                'nl' => $nama_lengkap,
                'r' => $role
            ]);
            $newId = intval($pdo->lastInsertId());

            $newUserData = [
                'id_user' => $newId,
                'username' => $username,
                'email' => $email,
                'nama_lengkap' => $nama_lengkap,
                'role' => $role,
                'role_label' => ($role === 'superadmin') ? 'Super Admin / APJ' : 'Admin Sales Operations'
            ];

            // Auto-login session for the newly registered admin
            $_SESSION['admin_logged_in'] = true;
            $_SESSION['id_user'] = $newId;
            $_SESSION['username'] = $username;
            $_SESSION['nama_lengkap'] = $nama_lengkap;
            $_SESSION['role'] = $role;
            $_SESSION['email'] = $email;

            sendJsonResponse(201, $newUserData, 'Akun admin baru berhasil didaftarkan dan login!');

        } catch (Exception $e) {
            sendJsonResponse(500, [], 'Gagal mendaftarkan akun admin: ' . $e->getMessage());
        }
    }

    // --- C. ACTION: LOGIN (Default POST) ---
    $username_or_email = strtolower(trim($input['username_or_email'] ?? $input['username'] ?? ''));
    $password = trim($input['password'] ?? '');

    if (empty($username_or_email) || empty($password)) {
        sendJsonResponse(400, [], 'Username / Email dan Password wajib diisi.');
    }

    if ($pdo) {
        ensureUsersTableSchema($pdo);

        $stmt = $pdo->prepare("SELECT * FROM users WHERE LOWER(username) = :u OR LOWER(email) = :e LIMIT 1");
        $stmt->execute(['u' => $username_or_email, 'e' => $username_or_email]);
        $user = $stmt->fetch();

        if ($user) {
            $passwordValid = false;

            // 1. Verify with native password_verify (Bcrypt)
            if (password_verify($password, $user['password'])) {
                $passwordValid = true;
            }
            // 2. Compatibility fallback: if password is still plain text or MD5, re-hash with Bcrypt
            else if ($user['password'] === $password || md5($password) === $user['password']) {
                $passwordValid = true;
                $newHash = password_hash($password, PASSWORD_BCRYPT);
                $userId = $user['id_user'] ?? $user['id'];
                $pdo->prepare("UPDATE users SET password = :h WHERE id_user = :id")->execute(['h' => $newHash, 'id' => $userId]);
            }

            if ($passwordValid) {
                $idUser = intval($user['id_user'] ?? $user['id']);
                $normalizedRole = in_array($user['role'], ['superadmin', 'master_admin']) ? 'superadmin' : 'salesadmin';
                $roleLabel = ($normalizedRole === 'superadmin') ? 'Super Admin / APJ' : 'Admin Sales Operations';

                // Set PHP Session
                $_SESSION['admin_logged_in'] = true;
                $_SESSION['id_user'] = $idUser;
                $_SESSION['username'] = $user['username'];
                $_SESSION['nama_lengkap'] = $user['nama_lengkap'];
                $_SESSION['role'] = $normalizedRole;
                $_SESSION['email'] = $user['email'];

                $userData = [
                    'id_user' => $idUser,
                    'username' => $user['username'],
                    'email' => $user['email'],
                    'nama_lengkap' => $user['nama_lengkap'],
                    'role' => $normalizedRole,
                    'role_label' => $roleLabel
                ];

                sendJsonResponse(200, $userData, 'Login berhasil!');
            }
        }
    }

    // Default error response for invalid credentials
    sendJsonResponse(401, [], 'Username atau password salah.');
}
