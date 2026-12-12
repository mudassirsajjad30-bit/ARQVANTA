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

function formatProject(array $row): array
{
    $config = $row['design_config'];

    if (is_string($config)) {
        $config = json_decode($config, true) ?: [];
    }

    if (!is_array($config)) {
        $config = [];
    }

    return array_merge($config, [
        'id' => (int) $row['id'],
        'projectName' => $row['project_name'],
        'name' => $row['project_name'],
        'projectType' => $row['project_type'],
        'type' => $row['project_type'],
        'city' => $row['location'] ?? '',
        'plotSize' => $row['plot_size'] ?? '',
        'width' => $row['plot_width'] ?? '',
        'length' => $row['plot_length'] ?? '',
        'floors' => $row['floors'],
        'status' => $row['status'],
        'createdAt' => $row['created_at']
    ]);
}

function getProjectConfig(array $input): array
{
    $keys = [
        'country',
        'society',
        'phase',
        'plotNumber',
        'unit',
        'budget',
        'startDate'
    ];

    $config = [];

    foreach ($keys as $key) {
        if (array_key_exists($key, $input)) {
            $config[$key] = $input[$key];
        }
    }

    return $config;
}

try {
    $pdo = getDatabaseConnection();

    // GET: LIST ALL PROJECTS FOR LOGGED-IN USER
    if ($method === 'GET') {
        $statement = $pdo->prepare(
            'SELECT * FROM projects
             WHERE user_id = :user_id
             ORDER BY created_at DESC'
        );

        $statement->execute(['user_id' => $userId]);

        $projects = array_map(
            'formatProject',
            $statement->fetchAll()
        );

        sendJson(200, [
            'success' => true,
            'projects' => $projects
        ]);
    }

    // CREATE PROJECT
    if ($method === 'POST') {
        $name = trim($input['projectName'] ?? $input['name'] ?? '');
        $type = trim($input['projectType'] ?? $input['type'] ?? 'residential');
        $city = trim($input['city'] ?? '');
        $plotSize = trim((string) ($input['plotSize'] ?? ''));
        $unit = trim($input['unit'] ?? '');
        $width = $input['width'] ?? null;
        $length = $input['length'] ?? null;
        $floors = filter_var($input['floors'] ?? 1, FILTER_VALIDATE_INT);
        $config = getProjectConfig($input);

        if ($name === '') {
            sendJson(422, [
                'success' => false,
                'message' => 'Project name is required.'
            ]);
        }

        if ($floors === false || $floors < 1 || $floors > 10) {
            sendJson(422, [
                'success' => false,
                'message' => 'Floors must be between 1 and 10.'
            ]);
        }

        if ($plotSize !== '' && $unit !== '') {
            $plotSize .= ' ' . $unit;
        }

        $statement = $pdo->prepare(
            'INSERT INTO projects
                (user_id, project_name, location, plot_size,
                 plot_width, plot_length, floors, project_type, design_config)
             VALUES
                (:user_id, :project_name, :location, :plot_size,
                 :plot_width, :plot_length, :floors, :project_type,
                 CAST(:design_config AS JSONB))
             RETURNING *'
        );

        $statement->execute([
            'user_id' => $userId,
            'project_name' => $name,
            'location' => $city !== '' ? $city : null,
            'plot_size' => $plotSize !== '' ? $plotSize : null,
            'plot_width' => $width !== '' ? $width : null,
            'plot_length' => $length !== '' ? $length : null,
            'floors' => $floors,
            'project_type' => $type,
            'design_config' => json_encode($config, JSON_UNESCAPED_UNICODE)
        ]);

        sendJson(201, [
            'success' => true,
            'message' => 'Project created successfully.',
            'project' => formatProject($statement->fetch())
        ]);
    }

    // UPDATE PROJECT
    if ($method === 'PUT') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);

        if (!$id || $id < 1) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid project ID is required.'
            ]);
        }

        $name = trim($input['projectName'] ?? $input['name'] ?? '');
        $type = trim($input['projectType'] ?? $input['type'] ?? 'residential');
        $city = trim($input['city'] ?? '');
        $plotSize = trim((string) ($input['plotSize'] ?? ''));
        $unit = trim($input['unit'] ?? '');
        $width = $input['width'] ?? null;
        $length = $input['length'] ?? null;
        $floors = filter_var($input['floors'] ?? 1, FILTER_VALIDATE_INT);
        $config = getProjectConfig($input);

        if ($name === '') {
            sendJson(422, [
                'success' => false,
                'message' => 'Project name is required.'
            ]);
        }

        if ($floors === false || $floors < 1 || $floors > 10) {
            sendJson(422, [
                'success' => false,
                'message' => 'Floors must be between 1 and 10.'
            ]);
        }

        if ($plotSize !== '' && $unit !== '') {
            $plotSize .= ' ' . $unit;
        }

        $statement = $pdo->prepare(
            'UPDATE projects
             SET project_name = :project_name,
                 project_type = :project_type,
                 location = :location,
                 plot_size = :plot_size,
                 plot_width = :plot_width,
                 plot_length = :plot_length,
                 floors = :floors,
                 design_config = CAST(:design_config AS JSONB),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND user_id = :user_id
             RETURNING *'
        );

        $statement->execute([
            'project_name' => $name,
            'project_type' => $type,
            'location' => $city !== '' ? $city : null,
            'plot_size' => $plotSize !== '' ? $plotSize : null,
            'plot_width' => $width !== '' ? $width : null,
            'plot_length' => $length !== '' ? $length : null,
            'floors' => $floors,
            'design_config' => json_encode($config, JSON_UNESCAPED_UNICODE),
            'id' => $id,
            'user_id' => $userId
        ]);

        $project = $statement->fetch();

        if (!$project) {
            sendJson(404, [
                'success' => false,
                'message' => 'Project not found.'
            ]);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'Project updated successfully.',
            'project' => formatProject($project)
        ]);
    }

    // DELETE PROJECT
    if ($method === 'DELETE') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);

        if (!$id || $id < 1) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid project ID is required.'
            ]);
        }

        $statement = $pdo->prepare(
            'DELETE FROM projects
             WHERE id = :id AND user_id = :user_id'
        );

        $statement->execute([
            'id' => $id,
            'user_id' => $userId
        ]);

        if ($statement->rowCount() === 0) {
            sendJson(404, [
                'success' => false,
                'message' => 'Project not found.'
            ]);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'Project deleted successfully.'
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