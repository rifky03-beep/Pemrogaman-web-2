<?php
/**
 * PharmAdmin - Sales DSS API Endpoint
 * Implements Decision Tree Classification Algorithm (Pohon Keputusan SPK)
 * PT. Promed Raharjo
 */

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require_once __DIR__ . '/../config.php';

// Validasi Sesi Autentikasi (Route Guard Backend)
$userRole = $_SESSION['role'] ?? '';
$allowedRoles = ['superadmin', 'salesadmin', 'master_admin', 'sales_admin'];

if (empty($_SESSION['admin_logged_in']) || $_SESSION['admin_logged_in'] !== true || !in_array($userRole, $allowedRoles)) {
    http_response_code(403);
    echo json_encode([
        'status' => 403,
        'success' => false,
        'message' => 'Akses ditolak. Modul DSS Visit Priority hanya untuk Admin dan Tenaga Pemasaran.',
        'data' => []
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit();
}

$method = $_SERVER['REQUEST_METHOD'];
$pdo = getDbConnection();

/**
 * Decision Tree Algorithm for Partner Visit Priority
 * Input: Frekuensi Order (int), Riwayat Pembayaran (string)
 * Output: Array ['prioritas' => 'Tinggi'|'Sedang'|'Rendah', 'rule' => 'IF...THEN...']
 */
function classifyVisitPriorityDecisionTree($frekuensi, $riwayat_pembayaran) {
    if ($riwayat_pembayaran === 'Sering Terlambat') {
        return [
            'prioritas' => 'Rendah',
            'rule' => 'IF Pembayaran = Sering Terlambat THEN Prioritas Rendah'
        ];
    } else if ($riwayat_pembayaran === 'Kadang Terlambat') {
        if ($frekuensi >= 15) {
            return [
                'prioritas' => 'Sedang',
                'rule' => 'IF Pembayaran = Kadang Terlambat AND Frekuensi >= 15 THEN Prioritas Sedang'
            ];
        } else {
            return [
                'prioritas' => 'Rendah',
                'rule' => 'IF Pembayaran = Kadang Terlambat AND Frekuensi < 15 THEN Prioritas Rendah'
            ];
        }
    } else { // 'Lancar'
        if ($frekuensi >= 18) {
            return [
                'prioritas' => 'Tinggi',
                'rule' => 'IF Pembayaran = Lancar AND Frekuensi >= 18 THEN Prioritas Tinggi'
            ];
        } else if ($frekuensi >= 10) {
            return [
                'prioritas' => 'Sedang',
                'rule' => 'IF Pembayaran = Lancar AND Frekuensi 10-17 THEN Prioritas Sedang'
            ];
        } else {
            return [
                'prioritas' => 'Rendah',
                'rule' => 'IF Pembayaran = Lancar AND Frekuensi < 10 THEN Prioritas Rendah'
            ];
        }
    }
}

// ============================================================================
// 1. GET: Fetch All Partners / Filter / Decision Tree Stats
// ============================================================================
if ($method === 'GET') {
    if (!$pdo) sendJsonResponse(500, [], 'Database MySQL tidak terhubung.');

    $q = trim($_GET['q'] ?? '');
    $category = trim($_GET['category'] ?? 'all');
    $priority = trim($_GET['priority'] ?? 'all');

    $sql = "SELECT * FROM partners WHERE 1=1";
    $params = [];

    if (!empty($q)) {
        $sql .= " AND (LOWER(nama_mitra) LIKE :q OR LOWER(alamat) LIKE :q)";
        $params['q'] = '%' . strtolower($q) . '%';
    }

    if ($category !== 'all' && !empty($category)) {
        $sql .= " AND kategori = :cat";
        $params['cat'] = $category;
    }

    if ($priority !== 'all' && !empty($priority)) {
        $sql .= " AND prioritas = :prio";
        $params['prio'] = $priority;
    }

    $sql .= " ORDER BY frekuensi_order DESC, id ASC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $partners = $stmt->fetchAll();

    // Re-evaluate Decision Tree classification for all partners
    foreach ($partners as &$p) {
        $dtResult = classifyVisitPriorityDecisionTree($p['frekuensi_order'], $p['riwayat_pembayaran']);
        $p['prioritas'] = $dtResult['prioritas'];
        $p['keputusan_rule'] = $dtResult['rule'];
    }

    // Statistics breakdown
    $stats = [
        'total_mitra' => count($partners),
        'prioritas_tinggi' => count(array_filter($partners, fn($i) => $i['prioritas'] === 'Tinggi')),
        'prioritas_sedang' => count(array_filter($partners, fn($i) => $i['prioritas'] === 'Sedang')),
        'prioritas_rendah' => count(array_filter($partners, fn($i) => $i['prioritas'] === 'Rendah')),
    ];

    sendJsonResponse(200, [
        'algorithm' => 'Decision Tree (Pohon Keputusan SPK)',
        'stats' => $stats,
        'items' => $partners
    ], 'Data mitra binaan & hasil Decision Tree berhasil diambil.');
}

// ============================================================================
// 2. POST: Re-calculate / Recalibrate Decision Tree Rules Batch
// ============================================================================
if ($method === 'POST') {
    if (!$pdo) sendJsonResponse(500, [], 'Database MySQL tidak terhubung.');

    $stmt = $pdo->query("SELECT * FROM partners");
    $all = $stmt->fetchAll();

    $updatedCount = 0;
    $updateStmt = $pdo->prepare("UPDATE partners SET prioritas = :prio, keputusan_rule = :rule WHERE id = :id");

    foreach ($all as $p) {
        $dtResult = classifyVisitPriorityDecisionTree($p['frekuensi_order'], $p['riwayat_pembayaran']);
        $updateStmt->execute([
            'prio' => $dtResult['prioritas'],
            'rule' => $dtResult['rule'],
            'id' => $p['id']
        ]);
        $updatedCount++;
    }

    sendJsonResponse(200, ['recalculated_total' => $updatedCount], 'Klasifikasi Decision Tree untuk seluruh mitra berhasil dikalkulasi ulang!');
}
