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

$validDate = static function ($date): bool {
    if ($date === null || $date === '') {
        return true;
    }

    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $date)) {
        return false;
    }

    [$year, $month, $day] = array_map('intval', explode('-', $date));

    return checkdate($month, $day, $year);
};

try {
    $pdo = getDatabaseConnection();

    // GET: FETCH TIMELINE TASKS
    if ($method === 'GET') {
        $projectId = filter_var(
            $_GET['project_id'] ?? null,
            FILTER_VALIDATE_INT
        );

        if (isset($_GET['project_id']) && (!$projectId || $projectId < 1)) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid project ID is required.'
            ]);
        }

        $sql = '
            SELECT
                t.id,
                t.project_id,
                p.project_name,
                t.task_name,
                t.description,
                t.start_date,
                t.due_date,
                t.status,
                t.progress_percent,
                t.priority,
                t.sort_order,
                t.created_at,
                t.updated_at
            FROM project_timeline_tasks t
            INNER JOIN projects p ON p.id = t.project_id
            WHERE p.user_id = :user_id
        ';

        $params = ['user_id' => $userId];

        if ($projectId) {
            $sql .= ' AND t.project_id = :project_id';
            $params['project_id'] = $projectId;
        }

        $sql .= ' ORDER BY t.sort_order ASC, t.due_date ASC NULLS LAST, t.id ASC';

        $statement = $pdo->prepare($sql);
        $statement->execute($params);

        $tasks = $statement->fetchAll();

        sendJson(200, [
            'success' => true,
            'total' => count($tasks),
            'tasks' => $tasks
        ]);
    }

    // POST: CREATE TASK
    if ($method === 'POST') {
        $projectId = filter_var(
            $input['project_id'] ?? null,
            FILTER_VALIDATE_INT
        );

        $taskName = trim((string) ($input['task_name'] ?? ''));
        $description = trim((string) ($input['description'] ?? ''));
        $startDate = $input['start_date'] ?? null;
        $dueDate = $input['due_date'] ?? null;
        $status = $input['status'] ?? 'pending';
        $priority = $input['priority'] ?? 'medium';
        $progress = filter_var(
            $input['progress_percent'] ?? 0,
            FILTER_VALIDATE_INT
        );
        $sortOrder = filter_var(
            $input['sort_order'] ?? 0,
            FILTER_VALIDATE_INT
        );

        if (!$projectId || $projectId < 1) {
            sendJson(422, ['success' => false, 'message' => 'A valid project ID is required.']);
        }

        if ($taskName === '' || strlen($taskName) > 180) {
            sendJson(422, ['success' => false, 'message' => 'Task name is required and must be under 180 characters.']);
        }

        if (!in_array($status, ['pending', 'in_progress', 'completed'], true)) {
            sendJson(422, ['success' => false, 'message' => 'Invalid task status.']);
        }

        if (!in_array($priority, ['low', 'medium', 'high'], true)) {
            sendJson(422, ['success' => false, 'message' => 'Invalid task priority.']);
        }

        if ($progress === false || $progress < 0 || $progress > 100) {
            sendJson(422, ['success' => false, 'message' => 'Progress must be between 0 and 100.']);
        }

        if ($sortOrder === false || $sortOrder < 0) {
            sendJson(422, ['success' => false, 'message' => 'Invalid task order.']);
        }

        if (!$validDate($startDate) || !$validDate($dueDate)
            || ($startDate && $dueDate && $dueDate < $startDate)) {
            sendJson(422, ['success' => false, 'message' => 'Enter valid dates. Due date cannot be before start date.']);
        }

        $check = $pdo->prepare(
            'SELECT id FROM projects WHERE id = :project_id AND user_id = :user_id'
        );
        $check->execute([
            'project_id' => $projectId,
            'user_id' => $userId
        ]);

        if (!$check->fetch()) {
            sendJson(404, ['success' => false, 'message' => 'Project not found.']);
        }

        $statement = $pdo->prepare(
            'INSERT INTO project_timeline_tasks
                (project_id, task_name, description, start_date, due_date,
                 status, progress_percent, priority, sort_order)
             VALUES
                (:project_id, :task_name, :description, :start_date, :due_date,
                 :status, :progress, :priority, :sort_order)
             RETURNING *'
        );

        $statement->execute([
            'project_id' => $projectId,
            'task_name' => $taskName,
            'description' => $description !== '' ? $description : null,
            'start_date' => $startDate ?: null,
            'due_date' => $dueDate ?: null,
            'status' => $status,
            'progress' => $progress,
            'priority' => $priority,
            'sort_order' => $sortOrder
        ]);

        sendJson(201, [
            'success' => true,
            'message' => 'Timeline task created successfully.',
            'task' => $statement->fetch()
        ]);
    }

    // PUT: UPDATE TASK
    if ($method === 'PUT') {
        $taskId = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        $taskName = trim((string) ($input['task_name'] ?? ''));
        $description = trim((string) ($input['description'] ?? ''));
        $startDate = $input['start_date'] ?? null;
        $dueDate = $input['due_date'] ?? null;
        $status = $input['status'] ?? 'pending';
        $priority = $input['priority'] ?? 'medium';
        $progress = filter_var($input['progress_percent'] ?? 0, FILTER_VALIDATE_INT);
        $sortOrder = filter_var($input['sort_order'] ?? 0, FILTER_VALIDATE_INT);

        if (!$taskId || $taskId < 1) {
            sendJson(422, ['success' => false, 'message' => 'A valid task ID is required.']);
        }

        if ($taskName === '' || strlen($taskName) > 180) {
            sendJson(422, ['success' => false, 'message' => 'Task name is required and must be under 180 characters.']);
        }

        if (!in_array($status, ['pending', 'in_progress', 'completed'], true)
            || !in_array($priority, ['low', 'medium', 'high'], true)) {
            sendJson(422, ['success' => false, 'message' => 'Invalid status or priority.']);
        }

        if ($progress === false || $progress < 0 || $progress > 100
            || $sortOrder === false || $sortOrder < 0) {
            sendJson(422, ['success' => false, 'message' => 'Invalid progress or task order.']);
        }

        if (!$validDate($startDate) || !$validDate($dueDate)
            || ($startDate && $dueDate && $dueDate < $startDate)) {
            sendJson(422, ['success' => false, 'message' => 'Enter valid dates. Due date cannot be before start date.']);
        }

        $statement = $pdo->prepare(
            'UPDATE project_timeline_tasks t
             SET task_name = :task_name,
                 description = :description,
                 start_date = :start_date,
                 due_date = :due_date,
                 status = :status,
                 progress_percent = :progress,
                 priority = :priority,
                 sort_order = :sort_order,
                 updated_at = CURRENT_TIMESTAMP
             FROM projects p
             WHERE t.project_id = p.id
               AND p.user_id = :user_id
               AND t.id = :task_id
             RETURNING t.*'
        );

        $statement->execute([
            'task_name' => $taskName,
            'description' => $description !== '' ? $description : null,
            'start_date' => $startDate ?: null,
            'due_date' => $dueDate ?: null,
            'status' => $status,
            'progress' => $progress,
            'priority' => $priority,
            'sort_order' => $sortOrder,
            'user_id' => $userId,
            'task_id' => $taskId
        ]);

        $task = $statement->fetch();

        if (!$task) {
            sendJson(404, ['success' => false, 'message' => 'Timeline task not found.']);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'Timeline task updated successfully.',
            'task' => $task
        ]);
    }

    // DELETE: REMOVE TASK
    if ($method === 'DELETE') {
        $taskId = filter_var(
            $_GET['id'] ?? $input['id'] ?? null,
            FILTER_VALIDATE_INT
        );

        if (!$taskId || $taskId < 1) {
            sendJson(422, ['success' => false, 'message' => 'A valid task ID is required.']);
        }

        $statement = $pdo->prepare(
            'DELETE FROM project_timeline_tasks t
             USING projects p
             WHERE t.project_id = p.id
               AND p.user_id = :user_id
               AND t.id = :task_id
             RETURNING t.id'
        );

        $statement->execute([
            'user_id' => $userId,
            'task_id' => $taskId
        ]);

        if (!$statement->fetch()) {
            sendJson(404, ['success' => false, 'message' => 'Timeline task not found.']);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'Timeline task deleted successfully.'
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