<?php
session_start();
require 'db.php';
header('Content-Type: application/json; charset=utf-8');

// Проверка прав админа
if (!isset($_SESSION['admin_id'])) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Доступ запрещен']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

// GET: Получить список всех заказов с позициями
if ($method === 'GET') {
    $stmt = $pdo->query("SELECT * FROM orders ORDER BY created_at DESC");
    $orders = $stmt->fetchAll();

    // Для каждого заказа подтягиваем его позиции
    foreach ($orders as &$order) {
        $stmtItems = $pdo->prepare("SELECT oi.*, p.name AS product_name FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?");
        $stmtItems->execute([$order['id']]);
        $order['items'] = $stmtItems->fetchAll();
    }

    echo json_encode(['success' => true, 'orders' => $orders], JSON_UNESCAPED_UNICODE);
    exit;
}

// POST: Изменить статус заказа
if ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $orderId = (int)($data['order_id'] ?? 0);
    $newStatus = $data['status'] ?? '';

    if (!in_array($newStatus, ['new', 'processed', 'cancelled'])) {
        http_response_code(422);
        echo json_encode(['success' => false, 'message' => 'Некорректный статус']);
        exit;
    }

    try {
        $pdo->beginTransaction();

        // Получаем текущий статус заказа
        $stmt = $pdo->prepare("SELECT status FROM orders WHERE id = ? FOR UPDATE");
        $stmt->execute([$orderId]);
        $order = $stmt->fetch();

        if (!$order) {
            throw new Exception("Заказ не найден", 404);
        }

        // Если заказ отменяется, возвращаем остатки на склад
        if ($newStatus === 'cancelled' && $order['status'] !== 'cancelled') {
            $stmtItems = $pdo->prepare("SELECT product_id, quantity FROM order_items WHERE order_id = ?");
            $stmtItems->execute([$orderId]);
            $items = $stmtItems->fetchAll();

            foreach ($items as $item) {
                if ($item['product_id']) {
                    $stmtStock = $pdo->prepare("UPDATE products SET stock = stock + ? WHERE id = ?");
                    $stmtStock->execute([$item['quantity'], $item['product_id']]);
                }
            }
        }

        // Меняем статус
        $stmtUpdate = $pdo->prepare("UPDATE orders SET status = ? WHERE id = ?");
        $stmtUpdate->execute([$newStatus, $orderId]);

        $pdo->commit();
        echo json_encode(['success' => true, 'message' => 'Статус заказа обновлен']);

    } catch (Exception $e) {
        $pdo->rollBack();
        http_response_code($e->getCode() ?: 500);
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    }
    exit;
}

http_response_code(405);
echo json_encode(['success' => false, 'message' => 'Метод не поддерживается']);
?>