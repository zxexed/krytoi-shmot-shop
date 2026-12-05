<?php
$host = 'localhost';
$dbname = 'krytoi_shmot';
$user = 'root';
$pass = 'Hyperx338'; // <-- ВПИШИ СВОЙ ПАРОЛЬ ОТ MYSQL

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
     echo "ЖОПАААА!!!!!!!!!!"; 
} catch (PDOException $e) {
    die("Ошибка подключения: " . $e->getMessage());
}
?>