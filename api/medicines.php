<?php
/**
 * PharmAdmin - Master Data Medicine API Endpoint
 * Includes Levenshtein Distance Algorithm for Search Typo Suggestions
 * PT. Promed Raharjo
 */

require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$pdo = getDbConnection();

// ============================================================================
// 1. GET: Fetch List / Single / Search with Levenshtein Distance Correction
// ============================================================================
if ($method === 'GET') {
    $q = trim($_GET['q'] ?? '');
    $category = trim($_GET['category'] ?? 'all');
    $id = isset($_GET['id']) ? intval($_GET['id']) : null;

    if (!$pdo) {
        sendJsonResponse(500, [], 'Koneksi database MySQL tidak tersedia.');
    }

    if ($id) {
        $stmt = $pdo->prepare("SELECT * FROM medicines WHERE id = :id LIMIT 1");
        $stmt->execute(['id' => $id]);
        $med = $stmt->fetch();
        if ($med) {
            sendJsonResponse(200, $med, 'Detail obat ditemukan.');
        } else {
            sendJsonResponse(404, [], 'Data obat tidak ditemukan.');
        }
    }

    // Base Query
    $sql = "SELECT * FROM medicines WHERE 1=1";
    $params = [];

    if (!empty($q)) {
        $sql .= " AND (LOWER(nama_obat) LIKE :q1 OR LOWER(no_bpom) LIKE :q2 OR LOWER(komposisi) LIKE :q3 OR LOWER(terapi) LIKE :q4)";
        $likeQ = '%' . strtolower($q) . '%';
        $params['q1'] = $likeQ;
        $params['q2'] = $likeQ;
        $params['q3'] = $likeQ;
        $params['q4'] = $likeQ;
    }

    if ($category !== 'all' && !empty($category)) {
        if ($category === 'keras') {
            $sql .= " AND golongan = 'Obat Keras'";
        } else if ($category === 'bebas') {
            $sql .= " AND golongan = 'Obat Bebas'";
        } else if ($category === 'suplemen') {
            $sql .= " AND golongan = 'Suplemen'";
        }
    }

    $sql .= " ORDER BY id ASC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $results = $stmt->fetchAll();

    // ------------------------------------------------------------------------
    // Levenshtein Distance Algorithm for Typo Correction
    // ------------------------------------------------------------------------
    $suggestion = null;
    $minDistance = 999;

    if (!empty($q)) {
        // Fetch all medicine names to calculate Levenshtein distance
        $allStmt = $pdo->query("SELECT nama_obat FROM medicines");
        $allNames = $allStmt->fetchAll(PDO::FETCH_COLUMN);

        $cleanQ = strtolower($q);
        foreach ($allNames as $name) {
            $cleanName = strtolower($name);
            
            // Calculate Levenshtein Distance
            $dist = levenshtein($cleanQ, $cleanName);

            // Also check partial word distance if multi-word query
            $words = explode(' ', $cleanName);
            foreach ($words as $word) {
                $wordDist = levenshtein($cleanQ, $word);
                if ($wordDist < $dist) {
                    $dist = $wordDist;
                }
            }

            if ($dist < $minDistance && $dist > 0 && $dist <= 5) {
                $minDistance = $dist;
                $suggestion = $name;
            }
        }
    }

    sendJsonResponse(200, [
        'total' => count($results),
        'query' => $q,
        'levenshtein_suggestion' => $suggestion,
        'levenshtein_distance' => $suggestion ? $minDistance : null,
        'items' => $results
    ], 'Berhasil mengambil data obat.');
}

// ============================================================================
// 2. POST: Create New Medicine SKU
// ============================================================================
if ($method === 'POST') {
    if (!$pdo) sendJsonResponse(500, [], 'Database connection error.');

    $input = json_decode(file_get_contents('php://input'), true);

    $nama_obat = trim($input['nama_obat'] ?? '');
    $no_bpom = trim($input['no_bpom'] ?? '');
    $golongan = trim($input['golongan'] ?? 'Obat Bebas');
    $kemasan = trim($input['kemasan'] ?? '');
    $komposisi = trim($input['komposisi'] ?? '');
    $sediaan = trim($input['sediaan'] ?? '');
    $terapi = trim($input['terapi'] ?? 'Vitamin & Mineral');
    $hna_box = floatval($input['hna_box'] ?? 0);
    $gambar_produk = trim($input['gambar_produk'] ?? '');

    if (empty($nama_obat) || empty($no_bpom)) {
        sendJsonResponse(400, [], 'Nama obat dan nomor BPOM wajib diisi.');
    }

    // Auto calculate pricing
    $hna_ppn_box = round($hna_box * 1.11, 2);
    $hna_unit = round($hna_box / 30, 2);
    $hna_ppn_unit = round($hna_ppn_box / 30, 2);
    $het = round($hna_ppn_box * 1.25, 2);

    // Auto generate SKU Code
    $countStmt = $pdo->query("SELECT COUNT(*) FROM medicines");
    $nextNum = intval($countStmt->fetchColumn()) + 1;
    $sku_code = 'SKU-' . str_pad($nextNum, 3, '0', STR_PAD_LEFT);

    $sql = "INSERT INTO medicines (sku_code, nama_obat, no_bpom, golongan, kemasan, komposisi, sediaan, terapi, hna_box, hna_ppn_box, hna_unit, hna_ppn_unit, het, stock_status, gambar_produk) 
            VALUES (:sku, :nama, :bpom, :golongan, :kemasan, :komposisi, :sediaan, :terapi, :hna_box, :hna_ppn_box, :hna_unit, :hna_ppn_unit, :het, 'Tersedia', :gambar)";
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        'sku' => $sku_code,
        'nama' => $nama_obat,
        'bpom' => $no_bpom,
        'golongan' => $golongan,
        'kemasan' => $kemasan,
        'komposisi' => $komposisi,
        'sediaan' => $sediaan,
        'terapi' => $terapi,
        'hna_box' => $hna_box,
        'hna_ppn_box' => $hna_ppn_box,
        'hna_unit' => $hna_unit,
        'hna_ppn_unit' => $hna_ppn_unit,
        'het' => $het,
        'gambar' => $gambar_produk ?: null
    ]);

    $newId = $pdo->lastInsertId();
    sendJsonResponse(201, ['id' => $newId, 'sku_code' => $sku_code], 'SKU Obat berhasil ditambahkan ke database MySQL.');
}

// ============================================================================
// 3. PUT: Update Existing Medicine SKU
// ============================================================================
if ($method === 'PUT') {
    if (!$pdo) sendJsonResponse(500, [], 'Database connection error.');

    $input = json_decode(file_get_contents('php://input'), true);
    $id = intval($input['id'] ?? 0);

    if ($id <= 0) {
        sendJsonResponse(400, [], 'ID Obat tidak valid.');
    }

    $hna_box = floatval($input['hna_box'] ?? 0);
    $hna_ppn_box = round($hna_box * 1.11, 2);
    $hna_unit = round($hna_box / 30, 2);
    $hna_ppn_unit = round($hna_ppn_box / 30, 2);
    $het = round($hna_ppn_box * 1.25, 2);
    $gambar_produk = isset($input['gambar_produk']) ? trim($input['gambar_produk']) : null;

    $sql = "UPDATE medicines SET 
            nama_obat = :nama,
            no_bpom = :bpom,
            golongan = :golongan,
            kemasan = :kemasan,
            komposisi = :komposisi,
            sediaan = :sediaan,
            terapi = :terapi,
            hna_box = :hna_box,
            hna_ppn_box = :hna_ppn_box,
            hna_unit = :hna_unit,
            hna_ppn_unit = :hna_ppn_unit,
            het = :het,
            gambar_produk = :gambar
            WHERE id = :id";
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        'id' => $id,
        'nama' => trim($input['nama_obat']),
        'bpom' => trim($input['no_bpom']),
        'golongan' => trim($input['golongan']),
        'kemasan' => trim($input['kemasan']),
        'komposisi' => trim($input['komposisi']),
        'sediaan' => trim($input['sediaan']),
        'terapi' => trim($input['terapi']),
        'hna_box' => $hna_box,
        'hna_ppn_box' => $hna_ppn_box,
        'hna_unit' => $hna_unit,
        'hna_ppn_unit' => $hna_ppn_unit,
        'het' => $het,
        'gambar' => $gambar_produk
    ]);

    sendJsonResponse(200, ['id' => $id], 'Data SKU Obat berhasil diperbarui.');
}

// ============================================================================
// 4. DELETE: Delete Medicine SKU
// ============================================================================
if ($method === 'DELETE') {
    if (!$pdo) sendJsonResponse(500, [], 'Database connection error.');

    $input = json_decode(file_get_contents('php://input'), true);
    $id = intval($_GET['id'] ?? $input['id'] ?? 0);

    if ($id <= 0) {
        sendJsonResponse(400, [], 'ID Obat tidak valid.');
    }

    $stmt = $pdo->prepare("DELETE FROM medicines WHERE id = :id");
    $stmt->execute(['id' => $id]);

    sendJsonResponse(200, ['id' => $id], 'Data SKU Obat berhasil dihapus.');
}
