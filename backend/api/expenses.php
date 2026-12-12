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

    // GET: VIEW PROJECT EXPENSES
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
            'SELECT e.*
             FROM project_expenses e
             INNER JOIN projects p ON p.id = e.project_id
             WHERE e.project_id = :project_id
               AND p.user_id = :user_id
             ORDER BY e.expense_date DESC, e.id DESC'
        );

        $statement->execute([
            'project_id' => $projectId,
            'user_id' => $userId
        ]);

        $expenses = $statement->fetchAll();

        sendJson(200, [
            'success' => true,
            'expenses' => $expenses
        ]);
    }

    // ADD OR UPDATE EXPENSE
    if ($method === 'POST' || $method === 'PUT') {
        $projectId = filter_var(
            $input['project_id'] ?? null,
            FILTER_VALIDATE_INT
        );

        $category = trim((string) ($input['category'] ?? ''));
        $description = trim((string) ($input['description'] ?? ''));
        $amount = $input['amount'] ?? null;
        $expenseDate = $input['expense_date'] ?? date('Y-m-d');

        if (!$projectId || $projectId < 1) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid project ID is required.'
            ]);
        }

        if ($category === '' || strlen($category) > 80) {
            sendJson(422, [
                'success' => false,
                'message' => 'Enter a valid expense category.'
            ]);
        }

        if (!is_numeric($amount) || !is_finite((float) $amount)
            || (float) $amount <= 0) {
            sendJson(422, [
                'success' => false,
                'message' => 'Expense amount must be greater than zero.'
            ]);
        }

        $dateObject = DateTime::createFromFormat('!Y-m-d', $expenseDate);

        if (!$dateObject || $dateObject->format('Y-m-d') !== $expenseDate) {
            sendJson(422, [
                'success' => false,
                'message' => 'Enter a valid expense date (YYYY-MM-DD).'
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

        if ($method === 'POST') {
            $statement = $pdo->prepare(
                'INSERT INTO project_expenses
                    (project_id, category, description, amount, expense_date)
                 VALUES
                    (:project_id, :category, :description, :amount, :expense_date)
                 RETURNING *'
            );

            $statement->execute([
                'project_id' => $projectId,
                'category' => $category,
                'description' => $description !== '' ? $description : null,
                'amount' => $amount,
                'expense_date' => $expenseDate
            ]);

            sendJson(201, [
                'success' => true,
                'message' => 'Expense added successfully.',
                'expense' => $statement->fetch()
            ]);
        }

        // UPDATE EXISTING EXPENSE
        $expenseId = filter_var(
            $input['id'] ?? null,
            FILTER_VALIDATE_INT
        );

        if (!$expenseId || $expenseId < 1) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid expense ID is required.'
            ]);
        }

        $statement = $pdo->prepare(
            'UPDATE project_expenses e
             SET category = :category,
                 description = :description,
                 amount = :amount,
                 expense_date = :expense_date,
                 updated_at = CURRENT_TIMESTAMP
             FROM projects p
             WHERE e.id = :expense_id
               AND e.project_id = :project_id
               AND p.id = e.project_id
               AND p.user_id = :user_id
             RETURNING e.*'
        );

        $statement->execute([
            'category' => $category,
            'description' => $description !== '' ? $description : null,
            'amount' => $amount,
            'expense_date' => $expenseDate,
            'expense_id' => $expenseId,
            'project_id' => $projectId,
            'user_id' => $userId
        ]);

        $expense = $statement->fetch();

        if (!$expense) {
            sendJson(404, [
                'success' => false,
                'message' => 'Expense not found.'
            ]);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'Expense updated successfully.',
            'expense' => $expense
        ]);
    }

    // DELETE EXPENSE
    if ($method === 'DELETE') {
        $expenseId = filter_var(
            $input['id'] ?? null,
            FILTER_VALIDATE_INT
        );

        if (!$expenseId || $expenseId < 1) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid expense ID is required.'
            ]);
        }

        $statement = $pdo->prepare(
            'DELETE FROM project_expenses e
             USING projects p
             WHERE e.id = :expense_id
               AND p.id = e.project_id
               AND p.user_id = :user_id'
        );

        $statement->execute([
            'expense_id' => $expenseId,
            'user_id' => $userId
        ]);

        if ($statement->rowCount() === 0) {
            sendJson(404, [
                'success' => false,
                'message' => 'Expense not found.'
            ]);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'Expense deleted successfully.'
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