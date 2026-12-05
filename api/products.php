<?php
require 'db.php';
header('Content-Type: application/json; charset=utf-8');

// Получаем параметры из URL (если их нет, ставим значения по умолчанию)
$page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
$limit = 10; // По ТЗ не более 10 записей на страницу
$offset = ($page - 1) * $limit;

// Условия для WHERE
$where = [];
$params = [];

if (isset($_GET['category']) && !empty($_GET['category'])) {
    $where[] = "category_id = ?";
    $params[] = $_GET['category'];
}

if (isset($_GET['min_price']) && !empty($_GET['min_price'])) {
    $where[] = "price >= ?";
    $params[] = $_GET['min_price'];
}

if (isset($_GET['max_price']) && !empty($_GET['max_price'])) {
    $where[] = "price <= ?";
    $params[] = $_GET['max_price'];
}

// Собираем SQL-запрос
$sql = "SELECT * FROM products";
if (count($where) > 0) {
    $sql .= " WHERE " . implode(" AND ", $where);
}

// Сначала считаем общее количество записей (для пагинации)
$countSql = str_replace("SELECT *", "SELECT COUNT(*)", $sql);
$stmt = $pdo->prepare($countSql);
$stmt->execute($params);
$total = $stmt->fetchColumn();

// Добавляем LIMIT и OFFSET
$sql .= " ORDER BY id ASC LIMIT $limit OFFSET $offset";

// Получаем сами товары
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$products = $stmt->fetchAll();

// Отдаем результат с информацией о пагинации
echo json_encode([
    'page' => $page,
    'limit' => $limit,
    'total' => (int)$total,
    'total_pages' => ceil($total / $limit),
    'products' => $products
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
?>