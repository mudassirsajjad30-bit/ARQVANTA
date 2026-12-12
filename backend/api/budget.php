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

$userId = (int) $_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];
$input = getJsonInput();

try {
    $pdo = getDatabaseConnection();

    // GET: PROJECT BUDGET SUMMARY
    if ($method === 'GET') {
        $projectId = filter_var(
            $_GET['project_id'] ?? null,
            FILTER_VALIDATE_INT
        );

        if (!$projectId || $projectId < 1) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid project ID is required.'
            ]);
        }

        $statement = $pdo->prepare(
            'SELECT
                p.id AS project_id,
                p.project_name,
                pb.id AS budget_id,
                pb.total_budget,
                pb.currency,
                pb.notes,
                COALESCE(e.total_expenses, 0) AS total_expenses
             FROM projects p
             LEFT JOIN project_budgets pb
                ON pb.project_id = p.id
             LEFT JOIN (
                SELECT project_id, SUM(amount) AS total_expenses
                FROM project_expenses
                GROUP BY project_id
             ) e ON e.project_id = p.id
             WHERE p.id = :project_id
               AND p.user_id = :user_id'
        );

        $statement->execute([
            'project_id' => $projectId,
            'user_id' => $userId
        ]);

        $row = $statement->fetch();

        if (!$row) {
            sendJson(404, [
                'success' => false,
                'message' => 'Project not found.'
            ]);
        }

        $totalBudget = (float) ($row['total_budget'] ?? 0);
        $totalExpenses = (float) $row['total_expenses'];
        $remaining = $totalBudget - $totalExpenses;

        $percentage = $totalBudget > 0
            ? round(($totalExpenses / $totalBudget) * 100, 2)
            : 0;

        sendJson(200, [
            'success' => true,
            'project' => [
                'id' => (int) $row['project_id'],
                'name' => $row['project_name']
            ],
            'budget' => $row['budget_id'] !== null ? [
                'id' => (int) $row['budget_id'],
                'total_budget' => $totalBudget,
                'currency' => $row['currency'],
                'notes' => $row['notes']
            ] : null,
            'summary' => [
                'total_budget' => $totalBudget,
                'total_expenses' => $totalExpenses,
                'remaining_balance' => $remaining,
                'used_percentage' => $percentage
            ]
        ]);
    }

    // POST / PUT: SAVE OR UPDATE PROJECT BUDGET
    if ($method === 'POST' || $method === 'PUT') {
        $projectId = filter_var(
            $input['project_id'] ?? null,
            FILTER_VALIDATE_INT
        );

        $budget = $input['total_budget'] ?? null;

        if (!$projectId || $projectId < 1) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid project ID is required.'
            ]);
        }

        if (!is_numeric($budget) || !is_finite((float) $budget)
            || (float) $budget < 0) {
            sendJson(422, [
                'success' => false,
                'message' => 'Enter a valid non-negative budget.'
            ]);
        }

        // VERIFY PROJECT OWNERSHIP
        $check = $pdo->prepare(
            'SELECT id FROM projects
             WHERE id = :project_id AND user_id = :user_id'
        );

        $check->execute([
            'project_id' => $projectId,
            'user_id' => $userId
        ]);

        if (!$check->fetch()) {
            sendJson(404, [
                'success' => false,
                'message' => 'Project not found.'
            ]);
        }

        $notes = trim((string) ($input['notes'] ?? ''));

        // INSERT OR UPDATE BUDGET
        $statement = $pdo->prepare(
            'INSERT INTO project_budgets
                (project_id, total_budget, currency, notes)
             VALUES
                (:project_id, :total_budget, :currency, :notes)
             ON CONFLICT (project_id)
             DO UPDATE SET
                total_budget = EXCLUDED.total_budget,
                currency = EXCLUDED.currency,
                notes = EXCLUDED.notes,
                updated_at = CURRENT_TIMESTAMP
             RETURNING *'
        );

        $statement->execute([
            'project_id' => $projectId,
            'total_budget' => $budget,
            'currency' => 'PKR',
            'notes' => $notes !== '' ? $notes : null
        ]);

        $saved = $statement->fetch();

        sendJson(200, [
            'success' => true,
            'message' => 'Project budget saved successfully.',
            'budget' => [
                'id' => (int) $saved['id'],
                'project_id' => (int) $saved['project_id'],
                'total_budget' => (float) $saved['total_budget'],
                'currency' => $saved['currency'],
                'notes' => $saved['notes']
            ]
        ]);
    }

    sendJson(405, [
        'success' => false,
        'message' => 'Method not allowed.'
    ]);

} catch (Throwable $error) {
    error_log($error->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'An unexpected server error occurred.'
    ]);
}