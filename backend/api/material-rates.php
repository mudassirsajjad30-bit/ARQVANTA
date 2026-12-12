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

function validateRateData(array $data): array
{
    $materialId = filter_var(
        $data['materialId'] ?? null,
        FILTER_VALIDATE_INT
    );

    $city = trim((string)($data['city'] ?? ''));
    $price = filter_var(
        $data['unitPrice'] ?? null,
        FILTER_VALIDATE_FLOAT
    );

    $source = trim((string)($data['sourceName'] ?? ''));
    $sourceUrl = trim((string)($data['sourceUrl'] ?? ''));
    $rateDate = trim((string)($data['rateDate'] ?? ''));
    $status = trim((string)($data['verificationStatus'] ?? 'indicative'));
    $notes = trim((string)($data['notes'] ?? ''));

    if ($materialId === false || $materialId <= 0) {
        sendJson(422, ['success' => false, 'message' => 'Select a valid material.']);
    }

    if ($city === '' || strlen($city) > 100) {
        sendJson(422, ['success' => false, 'message' => 'Enter a valid city.']);
    }

    if ($price === false || !is_finite((float)$price) || $price <= 0 || $price > 100000000) {
        sendJson(422, ['success' => false, 'message' => 'Enter a valid positive material rate.']);
    }

    if ($source === '' || strlen($source) > 180) {
        sendJson(422, ['success' => false, 'message' => 'Enter the rate source or supplier name.']);
    }

    if ($sourceUrl !== '' && !filter_var($sourceUrl, FILTER_VALIDATE_URL)) {
        sendJson(422, ['success' => false, 'message' => 'Enter a valid source URL.']);
    }

    $dateObject = DateTimeImmutable::createFromFormat('!Y-m-d', $rateDate);

    if (!$dateObject || $dateObject->format('Y-m-d') !== $rateDate) {
        sendJson(422, ['success' => false, 'message' => 'Enter a valid rate date in YYYY-MM-DD format.']);
    }

    if ($dateObject > new DateTimeImmutable('today')) {
        sendJson(422, ['success' => false, 'message' => 'Rate date cannot be in the future.']);
    }

    $allowedStatuses = ['official', 'published', 'indicative', 'supplier_verified'];

    if (!in_array($status, $allowedStatuses, true)) {
        sendJson(422, ['success' => false, 'message' => 'Invalid verification status.']);
    }

    if (strlen($notes) > 2000) {
        sendJson(422, ['success' => false, 'message' => 'Notes cannot exceed 2000 characters.']);
    }

    return [
        'materialId' => $materialId,
        'city' => $city,
        'unitPrice' => $price,
        'sourceName' => $source,
        'sourceUrl' => $sourceUrl !== '' ? $sourceUrl : null,
        'rateDate' => $rateDate,
        'verificationStatus' => $status,
        'notes' => $notes !== '' ? $notes : null
    ];
}

try {
    $db = getDatabaseConnection();
    $method = $_SERVER['REQUEST_METHOD'];

    // GET: Full rate history for a city.
    if ($method === 'GET' && ($_GET['history'] ?? '') === '1') {
        $city = trim((string)($_GET['city'] ?? 'Islamabad'));

        if ($city === '' || strlen($city) > 100) {
            sendJson(422, ['success' => false, 'message' => 'Enter a valid city.']);
        }

        $stmt = $db->prepare("
            SELECT
                mr.id AS rate_id,
                mr.material_id,
                m.material_name,
                m.category,
                m.unit,
                mr.city,
                mr.unit_price,
                mr.currency,
                mr.source_name,
                mr.source_url,
                mr.rate_date,
                mr.verification_status,
                mr.notes,
                mr.created_at
            FROM material_rates mr
            INNER JOIN materials m ON m.id = mr.material_id
            WHERE LOWER(mr.city) = LOWER(:city)
            ORDER BY mr.rate_date DESC, mr.id DESC
        ");

        $stmt->execute(['city' => $city]);

        sendJson(200, [
            'success' => true,
            'city' => $city,
            'history' => $stmt->fetchAll()
        ]);
    }

    // GET: Latest rate for each material.
    if ($method === 'GET') {
        $city = trim((string)($_GET['city'] ?? 'Islamabad'));

        if ($city === '' || strlen($city) > 100) {
            sendJson(422, ['success' => false, 'message' => 'Enter a valid city.']);
        }

        $stmt = $db->prepare("
            SELECT
                m.id,
                m.material_name,
                m.category,
                m.unit,
                latest.rate_id,
                latest.unit_price,
                latest.source_name,
                latest.source_url,
                latest.rate_date,
                latest.verification_status,
                latest.notes
            FROM materials m
            LEFT JOIN LATERAL (
                SELECT
                    id AS rate_id,
                    unit_price,
                    source_name,
                    source_url,
                    rate_date,
                    verification_status,
                    notes
                FROM material_rates
                WHERE material_id = m.id
                  AND LOWER(city) = LOWER(:city)
                ORDER BY rate_date DESC, id DESC
                LIMIT 1
            ) latest ON TRUE
            ORDER BY m.category, m.material_name
        ");

        $stmt->execute(['city' => $city]);

        sendJson(200, [
            'success' => true,
            'city' => $city,
            'materials' => $stmt->fetchAll()
        ]);
    }

    // POST: Add a new rate; old history remains preserved.
    if ($method === 'POST') {
        $data = validateRateData(getJsonInput());

        $materialCheck = $db->prepare('SELECT id FROM materials WHERE id = :id');
        $materialCheck->execute(['id' => $data['materialId']]);

        if (!$materialCheck->fetch()) {
            sendJson(404, ['success' => false, 'message' => 'Selected material was not found.']);
        }

        $insert = $db->prepare("
            INSERT INTO material_rates (
                material_id, city, unit_price, currency,
                source_name, source_url, rate_date,
                verification_status, notes
            )
            VALUES (
                :material_id, :city, :unit_price, 'PKR',
                :source_name, :source_url, :rate_date,
                :verification_status, :notes
            )
            RETURNING id
        ");

        $insert->execute([
            'material_id' => $data['materialId'],
            'city' => $data['city'],
            'unit_price' => $data['unitPrice'],
            'source_name' => $data['sourceName'],
            'source_url' => $data['sourceUrl'],
            'rate_date' => $data['rateDate'],
            'verification_status' => $data['verificationStatus'],
            'notes' => $data['notes']
        ]);

        sendJson(201, [
            'success' => true,
            'message' => 'Material rate saved successfully.',
            'rateId' => (int)$insert->fetchColumn()
        ]);
    }

    // PUT: Edit one existing rate record.
    if ($method === 'PUT') {
        $data = getJsonInput();

        $rateId = filter_var($data['rateId'] ?? null, FILTER_VALIDATE_INT);

        if ($rateId === false || $rateId <= 0) {
            sendJson(422, ['success' => false, 'message' => 'Invalid rate record ID.']);
        }

        $rate = validateRateData($data);

        $materialCheck = $db->prepare('SELECT id FROM materials WHERE id = :id');
        $materialCheck->execute(['id' => $rate['materialId']]);

        if (!$materialCheck->fetch()) {
            sendJson(404, ['success' => false, 'message' => 'Selected material was not found.']);
        }

        $update = $db->prepare("
            UPDATE material_rates
            SET
                material_id = :material_id,
                city = :city,
                unit_price = :unit_price,
                source_name = :source_name,
                source_url = :source_url,
                rate_date = :rate_date,
                verification_status = :verification_status,
                notes = :notes
            WHERE id = :rate_id
            RETURNING id
        ");

        $update->execute([
            'material_id' => $rate['materialId'],
            'city' => $rate['city'],
            'unit_price' => $rate['unitPrice'],
            'source_name' => $rate['sourceName'],
            'source_url' => $rate['sourceUrl'],
            'rate_date' => $rate['rateDate'],
            'verification_status' => $rate['verificationStatus'],
            'notes' => $rate['notes'],
            'rate_id' => $rateId
        ]);

        if (!$update->fetchColumn()) {
            sendJson(404, ['success' => false, 'message' => 'Rate record was not found.']);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'Material rate updated successfully.',
            'rateId' => $rateId
        ]);
    }

    header('Allow: GET, POST, PUT');

    sendJson(405, [
        'success' => false,
        'message' => 'Method not allowed.'
    ]);

} catch (PDOException $e) {
    error_log('Material rates database error: ' . $e->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'Material rates database operation failed.'
    ]);

} catch (Throwable $e) {
    error_log('Material rates API error: ' . $e->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'An unexpected material rates error occurred.'
    ]);
}