<?php
/**
 * PharmAdmin - Orders & WhatsApp Checkout API Endpoint
 * Features: Order Verification (Menunggu Verifikasi, Diverifikasi, Ditolak)
 * Validation: Nama Pemesan / Apoteker PIC, No SIPA, Summary Items
 * PT. Promed Raharjo
 */

require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$pdo = getDbConnection();

/**
 * Auto-migration: ensure verification columns exist in MySQL orders table
 */
function ensureOrderVerificationColumns($pdo) {
    if (!$pdo) return;
    try {
        $cols = $pdo->query("SHOW COLUMNS FROM orders")->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array('nama_pic', $cols)) {
            $pdo->exec("ALTER TABLE orders ADD COLUMN nama_pic VARCHAR(100) NULL AFTER customer_phone");
        }
        if (!in_array('no_sipa', $cols)) {
            $pdo->exec("ALTER TABLE orders ADD COLUMN no_sipa VARCHAR(100) NULL AFTER nama_pic");
        }
        if (!in_array('status_verifikasi', $cols)) {
            $pdo->exec("ALTER TABLE orders ADD COLUMN status_verifikasi ENUM('Menunggu Verifikasi', 'Diverifikasi', 'Ditolak') NOT NULL DEFAULT 'Menunggu Verifikasi' AFTER no_sipa");
        }
    } catch (Exception $e) {
        // Silently continue if table does not exist yet or user lacks ALTER permissions
    }
}

// ----------------------------------------------------------------------------
// 1. POST: Create New Order with Status "Menunggu Verifikasi"
// ----------------------------------------------------------------------------
if ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);

    $customer_name = trim($input['customer_name'] ?? 'Pelanggan Klinik B2B');
    $nama_pic = trim($input['nama_pic'] ?? '');
    $no_sipa = trim($input['no_sipa'] ?? '');
    $customer_phone = trim($input['customer_phone'] ?? '085710226664');
    $items = $input['items'] ?? [];

    if (empty($items)) {
        sendJsonResponse(400, [], 'Keranjang pesanan kosong.');
    }

    if (empty($nama_pic)) {
        sendJsonResponse(400, [], 'Nama Pemesan / Apoteker PIC wajib diisi.');
    }

    if (empty($no_sipa)) {
        sendJsonResponse(400, [], 'Nomor SIPA / Izin Apotek wajib diisi.');
    }

    $total_price = 0;
    foreach ($items as $item) {
        $qty = intval($item['qty'] ?? 1);
        $price = floatval($item['price'] ?? 0);
        $total_price += ($qty * $price);
    }

    // Auto generate PO Number: PO-YYYYMMDD-XXX
    $order_no = 'PO-' . date('Ymd') . '-' . str_pad(rand(1, 999), 3, '0', STR_PAD_LEFT);
    $status_verifikasi = 'Menunggu Verifikasi';

    if ($pdo) {
        ensureOrderVerificationColumns($pdo);
        try {
            $pdo->beginTransaction();

            $stmt = $pdo->prepare("INSERT INTO orders (order_no, customer_name, customer_phone, nama_pic, no_sipa, status_verifikasi, total_price, status) 
                                   VALUES (:no, :name, :phone, :pic, :sipa, :verif, :total, 'Pending')");
            $stmt->execute([
                'no' => $order_no,
                'name' => $customer_name,
                'phone' => $customer_phone,
                'pic' => $nama_pic,
                'sipa' => $no_sipa,
                'verif' => $status_verifikasi,
                'total' => $total_price
            ]);
            $order_id = $pdo->lastInsertId();

            $itemStmt = $pdo->prepare("INSERT INTO order_items (order_id, medicine_id, nama_obat, qty, packaging, price, subtotal) 
                                       VALUES (:oid, :mid, :nama, :qty, :pkg, :price, :subtotal)");

            foreach ($items as $item) {
                $qty = intval($item['qty'] ?? 1);
                $price = floatval($item['price'] ?? 0);
                $subtotal = $qty * $price;

                $itemStmt->execute([
                    'oid' => $order_id,
                    'mid' => isset($item['medicine_id']) ? intval($item['medicine_id']) : null,
                    'nama' => trim($item['name'] ?? 'Obat Farmasi'),
                    'qty' => $qty,
                    'pkg' => trim($item['packaging'] ?? 'Box'),
                    'price' => $price,
                    'subtotal' => $subtotal
                ]);
            }

            $pdo->commit();

            sendJsonResponse(201, [
                'order_id' => $order_id,
                'order_no' => $order_no,
                'customer_name' => $customer_name,
                'nama_pic' => $nama_pic,
                'no_sipa' => $no_sipa,
                'status_verifikasi' => $status_verifikasi,
                'customer_phone' => $customer_phone,
                'total_price' => $total_price,
                'items_count' => count($items),
                'whatsapp_target' => '6285710226664'
            ], 'Pesanan PO berhasil disimpan dengan status Menunggu Verifikasi!');

        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            sendJsonResponse(500, [], 'Gagal menyimpan pesanan: ' . $e->getMessage());
        }
    } else {
        // Fallback response if DB offline
        sendJsonResponse(200, [
            'order_no' => $order_no,
            'customer_name' => $customer_name,
            'nama_pic' => $nama_pic,
            'no_sipa' => $no_sipa,
            'status_verifikasi' => $status_verifikasi,
            'total_price' => $total_price,
            'whatsapp_target' => '6285710226664'
        ], 'Pesanan PO dikonfirmasi (Mode Sesi).');
    }
}

// ----------------------------------------------------------------------------
// 2. GET: List All Orders with Verification Status and Item Details
// ----------------------------------------------------------------------------
if ($method === 'GET') {
    if (!$pdo) sendJsonResponse(500, [], 'Database MySQL tidak terhubung.');
    ensureOrderVerificationColumns($pdo);

    $id = isset($_GET['id']) ? intval($_GET['id']) : null;
    $status_verif = trim($_GET['status_verifikasi'] ?? '');

    $sql = "SELECT o.*, COUNT(i.id) as items_count 
            FROM orders o 
            LEFT JOIN order_items i ON o.id = i.order_id 
            WHERE 1=1";
    $params = [];

    if ($id) {
        $sql .= " AND o.id = :id";
        $params['id'] = $id;
    }

    if (!empty($status_verif) && $status_verif !== 'all') {
        $sql .= " AND o.status_verifikasi = :sv";
        $params['sv'] = $status_verif;
    }

    $sql .= " GROUP BY o.id ORDER BY o.id DESC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $orders = $stmt->fetchAll();

    // Attach items array to each order
    if (!empty($orders)) {
        $orderIds = array_column($orders, 'id');
        $placeholders = implode(',', array_fill(0, count($orderIds), '?'));
        $itemStmt = $pdo->prepare("SELECT * FROM order_items WHERE order_id IN ($placeholders) ORDER BY id ASC");
        $itemStmt->execute($orderIds);
        $allItems = $itemStmt->fetchAll();

        $itemsGrouped = [];
        foreach ($allItems as $it) {
            $itemsGrouped[$it['order_id']][] = $it;
        }

        foreach ($orders as &$ord) {
            $ord['items'] = $itemsGrouped[$ord['id']] ?? [];
        }
    }

    sendJsonResponse(200, $orders, 'Daftar pesanan PO berhasil diambil.');
}

// ----------------------------------------------------------------------------
// 3. PUT / PATCH: Update Verification Status ('Diverifikasi' or 'Ditolak')
// ----------------------------------------------------------------------------
if ($method === 'PUT' || $method === 'PATCH') {
    if (!$pdo) sendJsonResponse(500, [], 'Database MySQL tidak terhubung.');
    ensureOrderVerificationColumns($pdo);

    $input = json_decode(file_get_contents('php://input'), true);
    $id = intval($input['id'] ?? 0);
    $status_verifikasi = trim($input['status_verifikasi'] ?? '');

    $allowedStatuses = ['Menunggu Verifikasi', 'Diverifikasi', 'Ditolak'];
    if ($id <= 0 || !in_array($status_verifikasi, $allowedStatuses)) {
        sendJsonResponse(400, [], 'ID pesanan atau status verifikasi tidak valid. Pilihan: ' . implode(', ', $allowedStatuses));
    }

    $generalStatus = 'Pending';
    if ($status_verifikasi === 'Diverifikasi') {
        $generalStatus = 'Diproses';
    } elseif ($status_verifikasi === 'Ditolak') {
        $generalStatus = 'Dibatalkan';
    }

    $stmt = $pdo->prepare("UPDATE orders SET status_verifikasi = :sv, status = :st WHERE id = :id");
    $stmt->execute([
        'sv' => $status_verifikasi,
        'st' => $generalStatus,
        'id' => $id
    ]);

    sendJsonResponse(200, [
        'id' => $id,
        'status_verifikasi' => $status_verifikasi,
        'status' => $generalStatus
    ], "Status verifikasi pesanan berhasil diubah menjadi '{$status_verifikasi}'.");
}
