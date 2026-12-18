<?php
session_start();
require 'db.php';
header('Content-Type: application/json; charset=utf-8');

// Получаем JSON
$data = json_decode(file_get_contents('php://input'), true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Некорректный JSON']);
    exit;
}

// 1. Валидация базовых полей
$name = trim($data['name'] ?? '');
$phone = trim($data['phone'] ?? '');
$email = trim($data['email'] ?? '');
$delivery = $data['delivery'] ?? '';
$address = trim($data['address'] ?? '');
$items = $data['items'] ?? [];

if (empty($name)) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => 'Имя обязательно']);
    exit;
}
if (empty($phone)) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => 'Телефон обязателен']);
    exit;
}
if (!in_array($delivery, ['pickup', 'courier'])) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => 'Некорректный способ доставки']);
    exit;
}
if ($delivery === 'courier' && empty($address)) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => 'Адрес обязателен для доставки курьером']);
    exit;
}
if (empty($items) || !is_array($items)) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => 'Корзина пуста']);
    exit;
}

try {
    $pdo->beginTransaction();

    $total = 0;
    $itemsToInsert = [];

    // 2. Проверяем каждый товар: остаток и количество
    foreach ($items as $item) {
        $productId = (int)($item['product_id'] ?? 0);
        $quantity = (int)($item['quantity'] ?? 0);

        if ($productId <= 0 || $quantity <= 0) {
            throw new Exception("Некорректное количество или ID товара", 422);
        }

        // Блокируем строку товара (FOR UPDATE), чтобы избежать гонок при одновременных заказах
        $stmt = $pdo->prepare("SELECT id, price, stock, name FROM products WHERE id = ? FOR UPDATE");
        $stmt->execute([$productId]);
        $product = $stmt->fetch();

        if (!$product) {
            throw new Exception("Товар с ID $productId не найден", 404);
        }

        if ($product['stock'] < $quantity) {
            throw new Exception("Недостаточно товара '{$product['name']}' на складе (осталось {$product['stock']})", 409);
        }

        // Списываем остаток
        $updateStock = $pdo->prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
        $updateStock->execute([$quantity, $productId]);

        $total += $product['price'] * $quantity;
        $itemsToInsert[] = [
            'product_id' => $productId,
            'quantity' => $quantity,
            'price' => $product['price']
        ];
    }

    // 3. Создаем заказ
    $userId = $_SESSION['user_id'] ?? null; // если пользователь авторизован
    $stmt = $pdo->prepare("INSERT INTO orders (customer_name, phone, email, delivery_method, address, total_price, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $stmt->execute([$name, $phone, $email, $delivery, $address, $total, $userId]);
    $orderId = $pdo->lastInsertId();

    // 4. Добавляем позиции заказа
    $stmtItem = $pdo->prepare("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");
    foreach ($itemsToInsert as $it) {
        $stmtItem->execute([$orderId, $it['product_id'], $it['quantity'], $it['price']]);
    }

    $pdo->commit();
    echo json_encode(['success' => true, 'order_id' => $orderId, 'total' => $total]);

} catch (Exception $e) {
    $pdo->rollBack();
    $code = $e->getCode() ?: 500;
    http_response_code($code);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>