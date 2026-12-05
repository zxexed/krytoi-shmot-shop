<?php
session_start();
require 'db.php';
header('Content-Type: application/json; charset=utf-8');

$data = json_decode(file_get_contents('php://input'), true);

if (isset($data['username']) && isset($data['password'])) {
    $stmt = $pdo->prepare("SELECT * FROM admins WHERE username = ?");
    $stmt->execute([$data['username']]);
    $admin = $stmt->fetch();

    if ($admin && password_verify($data['password'], $admin['password_hash'])) {
        // Создаем сессию (запоминаем, что админ вошел)
        $_SESSION['admin_id'] = $admin['id'];
        $_SESSION['admin_username'] = $admin['username'];
        
        echo json_encode(['success' => true, 'message' => 'Вход выполнен']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Неверный логин или пароль']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'Введите логин и пароль']);
}
?>