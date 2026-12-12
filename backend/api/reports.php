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
    header('Allow: GET');
    sendJson(405, [
        'success' => false,
        'message' => 'Only GET requests are allowed.'
    ]);
}

$userId = (int) $_SESSION['user_id'];

try {
    $pdo = getDatabaseConnection();

    // PROJECT OVERVIEW AND FINANCIAL TOTALS
    $summaryQuery = $pdo->prepare("
        SELECT
            COUNT(p.id) AS total_projects,
            COALESCE((
                SELECT SUM(b.total_budget)
                FROM project_budgets b
                INNER JOIN projects bp ON bp.id = b.project_id
                WHERE bp.user_id = :user_id
            ), 0) AS total_budget
        FROM projects p
        WHERE p.user_id = :user_id
    ");

    $summaryQuery->execute(['user_id' => $userId]);
    $summary = $summaryQuery->fetch();

    // EXPENSE TOTAL
    $expenseQuery = $pdo->prepare("
        SELECT
            COALESCE(SUM(e.amount), 0) AS total_expenses,
            COUNT(e.id) AS expense_count
        FROM project_expenses e
        INNER JOIN projects p ON p.id = e.project_id
        WHERE p.user_id = :user_id
    ");

    $expenseQuery->execute(['user_id' => $userId]);
    $expenseSummary = $expenseQuery->fetch();

    // ESTIMATE TOTALS
    $estimateQuery = $pdo->prepare("
        SELECT
            COALESCE(SUM(e.total_cost), 0) AS total_estimated_cost,
            COUNT(e.id) AS total_estimates
        FROM estimates e
        INNER JOIN projects p ON p.id = e.project_id
        WHERE p.user_id = :user_id
    ");

    $estimateQuery->execute(['user_id' => $userId]);
    $estimateSummary = $estimateQuery->fetch();

    // MATERIAL COST BREAKDOWN
    $materialQuery = $pdo->prepare("
        SELECT
            m.material_name,
            m.category,
            m.unit,
            COALESCE(SUM(pm.quantity), 0) AS total_quantity,
            COALESCE(SUM(pm.total_price), 0) AS total_cost
        FROM project_materials pm
        INNER JOIN projects p ON p.id = pm.project_id
        INNER JOIN materials m ON m.id = pm.material_id
        WHERE p.user_id = :user_id
        GROUP BY m.id, m.material_name, m.category, m.unit
        ORDER BY total_cost DESC
    ");

    $materialQuery->execute(['user_id' => $userId]);
    $materials = $materialQuery->fetchAll();

    // MONTHLY EXPENSE ANALYSIS (LAST 12 MONTHS INCLUDING ZERO MONTHS)
    $monthlyQuery = $pdo->prepare("
        WITH months AS (
            SELECT generate_series(
                date_trunc('month', CURRENT_DATE) - INTERVAL '11 months',
                date_trunc('month', CURRENT_DATE),
                INTERVAL '1 month'
            ) AS month_start
        ),
        monthly_totals AS (
            SELECT
                date_trunc('month', e.expense_date) AS month_start,
                SUM(e.amount) AS total
            FROM project_expenses e
            INNER JOIN projects p ON p.id = e.project_id
            WHERE p.user_id = :user_id
              AND e.expense_date >= date_trunc('month', CURRENT_DATE) - INTERVAL '11 months'
              AND e.expense_date < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
            GROUP BY date_trunc('month', e.expense_date)
        )
        SELECT
            TO_CHAR(months.month_start, 'YYYY-MM') AS month,
            COALESCE(monthly_totals.total, 0) AS total
        FROM months
        LEFT JOIN monthly_totals
            ON monthly_totals.month_start = months.month_start
        ORDER BY months.month_start ASC
    ");

    $monthlyQuery->execute(['user_id' => $userId]);
    $monthlyExpenses = $monthlyQuery->fetchAll();

    // PROJECT-WISE FINANCIAL REPORT
    $projectQuery = $pdo->prepare("
        SELECT
            p.id,
            p.project_name,
            p.project_type,
            p.location,
            p.status,
            COALESCE(b.total_budget, 0) AS budget,
            COALESCE(ex.expenses, 0) AS expenses,
            COALESCE(est.estimated_cost, 0) AS estimated_cost,
            COALESCE(mat.material_cost, 0) AS material_cost
        FROM projects p
        LEFT JOIN project_budgets b ON b.project_id = p.id
        LEFT JOIN (
            SELECT project_id, SUM(amount) AS expenses
            FROM project_expenses
            GROUP BY project_id
        ) ex ON ex.project_id = p.id
        LEFT JOIN (
            SELECT project_id, SUM(total_cost) AS estimated_cost
            FROM estimates
            GROUP BY project_id
        ) est ON est.project_id = p.id
        LEFT JOIN (
            SELECT project_id, SUM(total_price) AS material_cost
            FROM project_materials
            GROUP BY project_id
        ) mat ON mat.project_id = p.id
        WHERE p.user_id = :user_id
        ORDER BY p.created_at DESC
    ");

    $projectQuery->execute(['user_id' => $userId]);
    $projects = $projectQuery->fetchAll();

    $totalBudget = (float) $summary['total_budget'];
    $totalExpenses = (float) $expenseSummary['total_expenses'];

    sendJson(200, [
        'success' => true,
        'summary' => [
            'total_projects' => (int) $summary['total_projects'],
            'total_budget' => $totalBudget,
            'total_expenses' => $totalExpenses,
            'remaining_balance' => $totalBudget - $totalExpenses,
            'used_percentage' => $totalBudget > 0
                ? round(($totalExpenses / $totalBudget) * 100, 2)
                : 0,
            'total_estimated_cost' => (float) $estimateSummary['total_estimated_cost'],
            'total_estimates' => (int) $estimateSummary['total_estimates'],
            'expense_count' => (int) $expenseSummary['expense_count']
        ],
        'materials' => $materials,
        'monthly_expenses' => $monthlyExpenses,
        'projects' => $projects
    ]);

} catch (Throwable $error) {
    error_log('Reports API error: ' . $error->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'Unable to generate reports. Check the PHP server error log.'
    ]);
}