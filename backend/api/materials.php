<?php
declare(strict_types=1);

require_once __DIR__ . '/common.php';
require_once __DIR__ . '/../config/database.php';

try {
    $db = getDatabaseConnection();
    $method = $_SERVER['REQUEST_METHOD'];

    // GET: Fetch all materials
    if ($method === 'GET') {
        $stmt = $db->query("
            SELECT
                id,
                material_name,
                category,
                unit,
                unit_price,
                price_updated_at
            FROM materials
            ORDER BY category ASC, material_name ASC
        ");

        sendJson(200, [
            'success' => true,
            'materials' => $stmt->fetchAll()
        ]);
    }

    // POST: Add a new material
    if ($method === 'POST') {
        $data = getJsonInput();

        $name = trim((string)($data['materialName'] ?? ''));
        $category = trim((string)($data['category'] ?? ''));
        $unit = trim((string)($data['unit'] ?? ''));
        $price = $data['unitPrice'] ?? null;

        if ($name === '' || $category === '' || $unit === '') {
            sendJson(422, [
                'success' => false,
                'message' => 'Material name, category and unit are required.'
            ]);
        }

        if (
            $price === null ||
            !is_numeric($price) ||
            (float)$price < 0
        ) {
            sendJson(422, [
                'success' => false,
                'message' => 'Enter a valid non-negative material price.'
            ]);
        }

        $stmt = $db->prepare("
            INSERT INTO materials (
                material_name,
                category,
                unit,
                unit_price,
                price_updated_at
            )
            VALUES (
                :name,
                :category,
                :unit,
                :price,
                CURRENT_TIMESTAMP
            )
            RETURNING
                id,
                material_name,
                category,
                unit,
                unit_price,
                price_updated_at
        ");

        $stmt->execute([
            ':name' => $name,
            ':category' => $category,
            ':unit' => $unit,
            ':price' => (float)$price
        ]);

        sendJson(201, [
            'success' => true,
            'message' => 'Material added successfully.',
            'material' => $stmt->fetch()
        ]);
    }

    // PUT: Update material price
    if ($method === 'PUT') {
        $data = getJsonInput();

        $id = filter_var(
            $data['id'] ?? null,
            FILTER_VALIDATE_INT
        );

        $price = $data['unitPrice'] ?? null;

        if ($id === false || $id === null || $id < 1) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid material ID is required.'
            ]);
        }

        if (
            $price === null ||
            !is_numeric($price) ||
            (float)$price < 0
        ) {
            sendJson(422, [
                'success' => false,
                'message' => 'Enter a valid non-negative price.'
            ]);
        }

        $stmt = $db->prepare("
            UPDATE materials
            SET
                unit_price = :price,
                price_updated_at = CURRENT_TIMESTAMP
            WHERE id = :id
            RETURNING
                id,
                material_name,
                category,
                unit,
                unit_price,
                price_updated_at
        ");

        $stmt->execute([
            ':price' => (float)$price,
            ':id' => $id
        ]);

        $material = $stmt->fetch();

        if (!$material) {
            sendJson(404, [
                'success' => false,
                'message' => 'Material not found.'
            ]);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'Material price updated successfully.',
            'material' => $material
        ]);
    }

    header('Allow: GET, POST, PUT');

    sendJson(405, [
        'success' => false,
        'message' => 'Method not allowed.'
    ]);

} catch (PDOException $e) {

    error_log('Materials API database error: ' . $e->getMessage());

    if ($e->getCode() === '23505') {
        sendJson(409, [
            'success' => false,
            'message' => 'This material already exists.'
        ]);
    }

    sendJson(500, [
        'success' => false,
        'message' => 'Database operation failed. Check the PHP server error log.'
    ]);

} catch (Throwable $e) {

    error_log('Materials API error: ' . $e->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'An unexpected server error occurred.'
    ]);
}
