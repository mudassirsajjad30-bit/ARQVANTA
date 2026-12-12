<?php
declare(strict_types=1);

require_once __DIR__ . '/common.php';
require_once __DIR__ . '/../config/database.php';

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Lax'
]);

session_start();

if (empty($_SESSION['user_id'])) {
    sendJson(401, [
        'success' => false,
        'message' => 'Please log in first.'
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    sendJson(405, [
        'success' => false,
        'message' => 'Only GET requests are allowed.'
    ]);
}

$userId = (int) $_SESSION['user_id'];

try {
    $pdo = getDatabaseConnection();

    $statement = $pdo->prepare(
        'SELECT
            e.id AS estimate_id,
            e.project_id,
            p.project_name,
            e.material_cost,
            e.labor_cost,
            e.other_cost,
            e.contingency_cost,
            e.total_cost,
            e.currency,
            e.notes,
            e.created_at
         FROM estimates e
         INNER JOIN projects p ON p.id = e.project_id
         WHERE p.user_id = :user_id
         ORDER BY e.created_at DESC, e.id DESC'
    );

    $statement->execute(['user_id' => $userId]);

    $rows = $statement->fetchAll();

    $estimates = [];

    foreach ($rows as $row) {
        $notes = $row['notes'] ?? null;

        if (is_string($notes)) {
            $notes = json_decode($notes, true);
        }

        if (!is_array($notes)) {
            $notes = [];
        }

        $estimates[] = [
            'id' => (int) $row['estimate_id'],
            'projectId' => (int) $row['project_id'],
            'projectName' => $row['project_name'],
            'materialCost' => (float) $row['material_cost'],
            'laborCost' => (float) $row['labor_cost'],
            'otherCost' => (float) $row['other_cost'],
            'contingencyCost' => (float) $row['contingency_cost'],
            'totalCost' => (float) $row['total_cost'],
            'currency' => $row['currency'],
            'notes' => $notes,
            'createdAt' => $row['created_at']
        ];
    }

    sendJson(200, [
        'success' => true,
        'total' => count($estimates),
        'estimates' => $estimates
    ]);

} catch (Throwable $error) {
    error_log($error->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'Unable to load estimate history.'
    ]);
}