<?php
session_start();
require 'db.php';
header('Content-Type: application/json; charset=utf-8');

// ПРОВЕРКА ПРАВ: Если нет сессии, значит не админ
if (!isset($_SESSION['admin_id'])) {
    echo json_encode(['success' => false, 'message' => 'Доступ запрещен. Вы не админ.']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (isset($data['id']) && !empty($data['id'])) {
            $stmt = $pdo->prepare("UPDATE products SET name=?, description=?, price=?, category_id=?, image=? WHERE id=?");
            $stmt->execute([$data['name'], $data['description'] ?? '', $data['price'], $data['category_id'], $data['image'] ?? '', $data['id']]);
            echo json_encode(['success' => true, 'message' => 'Товар обновлен']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO products (name, description, price, category_id, image) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([$data['name'], $data['description'] ?? '', $data['price'], $data['category_id'], $data['image'] ?? '']);
            echo json_encode(['success' => true, 'id' => $pdo->lastInsertId(), 'message' => 'Товар добавлен']);
        }
        break;

    case 'DELETE':
        if (isset($_GET['id'])) {
            $stmt = $pdo->prepare("DELETE FROM products WHERE id=?");
            $stmt->execute([$_GET['id']]);
            echo json_encode(['success' => true, 'message' => 'Товар удален']);
        } else {
            echo json_encode(['success' => false, 'message' => 'Не указан ID']);
        }
        break;

    default:
        echo json_encode(['success' => false, 'message' => 'Метод не поддерживается']);
}
?>