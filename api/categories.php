<?php
require 'db.php';
header('Content-Type: application/json; charset=utf-8');

$stmt = $pdo->query("SELECT id, name, slug FROM categories ORDER BY id ASC");
$categories = $stmt->fetchAll();

echo json_encode(['success' => true, 'categories' => $categories], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
?>