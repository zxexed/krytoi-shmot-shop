<?php
require 'db.php';
header('Content-Type: application/json; charset=utf-8');

// Получаем JSON из тела запроса
$data = json_decode(file_get_contents('php://input'), true);

if (!$data || !isset($data['name']) || !isset($data['phone']) || !isset($data['items'])) {
    echo json_encode(['success' => false, 'message' => 'Недостаточно данных']);
    exit;
}

try {
    $pdo->beginTransaction();

    // Считаем общую сумму (по актуальным ценам из базы, как требует ТЗ)
    $total = 0;
    foreach ($data['items'] as $item) {
        $stmt = $pdo->prepare("SELECT price FROM products WHERE id = ?");
        $stmt->execute([$item['product_id']]);
        $product = $stmt->fetch();
        if (!$product) throw new Exception("Товар не найден");
        $total += $product['price'] * $item['quantity'];
    }

    // Создаем заказ
    $stmt = $pdo->prepare("INSERT INTO orders (customer_name, phone, email, delivery_method, address, total_price) VALUES (?, ?, ?, ?, ?, ?)");
    $stmt->execute([
        $data['name'],
        $data['phone'],
        $data['email'] ?? '',
        $data['delivery'],
        $data['address'] ?? '',
        $total
    ]);
    $orderId = $pdo->lastInsertId();

    // Добавляем позиции заказа
    foreach ($data['items'] as $item) {
        $stmt = $pdo->prepare("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");
        // Получаем актуальную цену еще раз
        $stmtPrice = $pdo->prepare("SELECT price FROM products WHERE id = ?");
        $stmtPrice->execute([$item['product_id']]);
        $price = $stmtPrice->fetchColumn();
        
        $stmt->execute([$orderId, $item['product_id'], $item['quantity'], $price]);
    }

    $pdo->commit();
    echo json_encode(['success' => true, 'order_id' => $orderId, 'total' => $total]);

} catch (Exception $e) {
    $pdo->rollBack();
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>