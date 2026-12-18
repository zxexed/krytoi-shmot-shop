<?php
require 'db.php';
header('Content-Type: application/json; charset=utf-8');

$page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
$limit = 10;
$offset = ($page - 1) * $limit;

$where = [];
$params = [];

if (!empty($_GET['category'])) {
    $where[] = "category_id = ?";
    $params[] = $_GET['category'];
}
if (!empty($_GET['min_price'])) {
    $where[] = "price >= ?";
    $params[] = $_GET['min_price'];
}
if (!empty($_GET['max_price'])) {
    $where[] = "price <= ?";
    $params[] = $_GET['max_price'];
}
if (!empty($_GET['search'])) {
    $where[] = "(name LIKE ? OR description LIKE ?)";
    $search = '%' . $_GET['search'] . '%';
    $params[] = $search;
    $params[] = $search;
}

// Сортировка
$sort = $_GET['sort'] ?? '';
$orderBy = "ORDER BY id ASC";
if ($sort === 'price_asc') $orderBy = "ORDER BY price ASC";
if ($sort === 'price_desc') $orderBy = "ORDER BY price DESC";
if ($sort === 'new') $orderBy = "ORDER BY id DESC";

$sql = "SELECT * FROM products";
if (count($where) > 0) {
    $sql .= " WHERE " . implode(" AND ", $where);
}

$countSql = str_replace("SELECT *", "SELECT COUNT(*)", $sql);
$stmt = $pdo->prepare($countSql);
$stmt->execute($params);
$total = $stmt->fetchColumn();

$sql .= " $orderBy LIMIT $limit OFFSET $offset";
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$products = $stmt->fetchAll();

echo json_encode([
    'page' => $page,
    'limit' => $limit,
    'total' => (int)$total,
    'total_pages' => ceil($total / $limit),
    'products' => $products
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
?>