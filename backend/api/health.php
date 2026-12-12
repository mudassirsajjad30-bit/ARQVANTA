<?php
declare(strict_types=1);

require_once __DIR__ . '/common.php';
require_once __DIR__ . '/../config/database.php';

try {
    $pdo = getDatabaseConnection();

    $statement = $pdo->query(
        'SELECT current_database() AS database_name, CURRENT_TIMESTAMP AS server_time'
    );

    $result = $statement->fetch();

    sendJson(200, [
        'success' => true,
        'message' => 'ARQVANTA database connected successfully.',
        'database' => $result['database_name'],
        'server_time' => $result['server_time']
    ]);
} catch (Throwable $error) {
    error_log($error->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'Database connection failed. Check the local PHP configuration.'
    ]);
}