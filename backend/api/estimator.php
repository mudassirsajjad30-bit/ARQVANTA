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

try {
    $db = getDatabaseConnection();
    $method = $_SERVER['REQUEST_METHOD'];

    // Selected city: defaults to Islamabad for older frontend requests.
    $city = trim((string)(
        $_GET['city'] ?? 'Islamabad'
    ));

    if ($method === 'POST') {
        $data = getJsonInput();
        $city = trim((string)(
            $data['city'] ?? 'Islamabad'
        ));
    }

    if ($city === '' || strlen($city) > 100) {
        sendJson(422, [
            'success' => false,
            'message' => 'Enter a valid city.'
        ]);
    }

    // Fetch materials with their latest rate for the selected city.
    $sql = "
        SELECT
            m.id,
            m.material_name,
            m.category,
            m.unit,
            latest.unit_price,
            latest.source_name,
            latest.source_url,
            latest.rate_date,
            latest.verification_status
        FROM materials m
        LEFT JOIN LATERAL (
            SELECT
                unit_price,
                source_name,
                source_url,
                rate_date,
                verification_status
            FROM material_rates
            WHERE material_id = m.id
              AND LOWER(city) = LOWER(:city)
            ORDER BY rate_date DESC, id DESC
            LIMIT 1
        ) latest ON TRUE
        ORDER BY m.category, m.material_name
    ";

    $rateStmt = $db->prepare($sql);
    $rateStmt->execute(['city' => $city]);
    $databaseMaterials = $rateStmt->fetchAll();

    // GET: Return city-specific rates for the frontend.
    if ($method === 'GET') {
        $available = count(array_filter(
            $databaseMaterials,
            static fn($m) => $m['unit_price'] !== null
        ));

        sendJson(200, [
            'success' => true,
            'city' => $city,
            'totalMaterials' => count($databaseMaterials),
            'availableRates' => $available,
            'materials' => $databaseMaterials
        ]);
    }

    // POST: Save a previously calculated estimate.
    if ($method === 'POST' && ($data['action'] ?? '') === 'save') {
        $projectId = filter_var(
            $data['projectId'] ?? null,
            FILTER_VALIDATE_INT
        );

        $estimate = $data['estimate'] ?? null;

        if (!$projectId || $projectId < 1 || !is_array($estimate)) {
            sendJson(422, [
                'success' => false,
                'message' => 'A valid project and calculated estimate are required.'
            ]);
        }

        $ownerStmt = $db->prepare(
            'SELECT id FROM projects
             WHERE id = :project_id AND user_id = :user_id'
        );

        $ownerStmt->execute([
            'project_id' => $projectId,
            'user_id' => (int) $_SESSION['user_id']
        ]);

        if (!$ownerStmt->fetch()) {
            sendJson(404, [
                'success' => false,
                'message' => 'Selected project was not found in your account.'
            ]);
        }

        $items = $estimate['items'] ?? [];

        if (!is_array($items) || count($items) === 0) {
            sendJson(422, [
                'success' => false,
                'message' => 'Estimate material breakdown is missing.'
            ]);
        }

        $materialCost = 0.0;
        $laborCost = 0.0;

        foreach ($items as $item) {
            if (!is_array($item)) {
                continue;
            }

            if (!isset($item['total']) || !is_numeric($item['total'])) {
                continue;
            }

            $itemTotal = (float) $item['total'];

            if ($itemTotal < 0) {
                sendJson(422, [
                    'success' => false,
                    'message' => 'Invalid material cost in estimate.'
                ]);
            }

            if (strtolower(trim((string)($item['name'] ?? ''))) === 'labour') {
                $laborCost += $itemTotal;
            } else {
                $materialCost += $itemTotal;
            }
        }

        $materialCost = round($materialCost, 2);
        $laborCost = round($laborCost, 2);
        $totalCost = round($materialCost + $laborCost, 2);

        $notes = json_encode([
            'city' => $estimate['city'] ?? '',
            'coveredArea' => $estimate['coveredArea'] ?? null,
            'floors' => $estimate['floors'] ?? null,
            'constructionType' => $estimate['constructionType'] ?? '',
            'missingRates' => $estimate['missingRates'] ?? [],
            'items' => $items,
            'disclaimer' => 'Indicative planning estimate; not a contractor quotation.'
        ], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);

        $db->beginTransaction();

        try {
            $saveStmt = $db->prepare(
                'INSERT INTO estimates
                    (project_id, material_cost, labor_cost,
                     other_cost, contingency_cost, total_cost,
                     currency, notes)
                 VALUES
                    (:project_id, :material_cost, :labor_cost,
                     0, 0, :total_cost, :currency, :notes)
                 RETURNING id'
            );

            $saveStmt->execute([
                'project_id' => $projectId,
                'material_cost' => $materialCost,
                'labor_cost' => $laborCost,
                'total_cost' => $totalCost,
                'currency' => 'PKR',
                'notes' => $notes
            ]);

            $estimateId = (int) $saveStmt->fetchColumn();

            $db->commit();

            sendJson(201, [
                'success' => true,
                'message' => 'Estimate saved successfully to your project.',
                'estimateId' => $estimateId,
                'projectId' => $projectId,
                'materialCost' => $materialCost,
                'laborCost' => $laborCost,
                'totalCost' => $totalCost
            ]);

        } catch (Throwable $error) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }

            throw $error;
        }
    }
    // POST: Calculate construction estimate.
    if ($method === 'POST') {
        $area = filter_var(
            $data['coveredArea'] ?? null,
            FILTER_VALIDATE_FLOAT
        );

        $floors = filter_var(
            $data['floors'] ?? 1,
            FILTER_VALIDATE_INT
        );

        $type = strtolower(trim(
            (string)($data['constructionType'] ?? 'grey')
        ));

        if ($area === false || $area <= 0 || $area > 1000000) {
            sendJson(422, [
                'success' => false,
                'message' => 'Enter a valid covered area in square feet.'
            ]);
        }

        if ($floors === false || $floors < 1 || $floors > 10) {
            sendJson(422, [
                'success' => false,
                'message' => 'Floors must be between 1 and 10.'
            ]);
        }

        if (!in_array($type, ['grey', 'complete'], true)) {
            sendJson(422, [
                'success' => false,
                'message' => 'Invalid construction type.'
            ]);
        }

        // Approximate planning factors per covered square foot.
        $factors = [
            'bricks' => ['quantity' => 8, 'unit' => 'piece'],
            'cement' => ['quantity' => 0.40, 'unit' => 'bag'],
            'sand' => ['quantity' => 1.50, 'unit' => 'cubic_ft'],
            'crush' => ['quantity' => 1.00, 'unit' => 'cubic_ft'],
            'steel' => ['quantity' => 3.50, 'unit' => 'kg'],
            'labour' => ['quantity' => 0.08, 'unit' => 'day']
        ];

        if ($type === 'complete') {
            $factors['paint'] = [
                'quantity' => 0.12,
                'unit' => 'liter'
            ];
            $factors['tiles'] = [
                'quantity' => 1.00,
                'unit' => 'sq_ft'
            ];
            $factors['electrical wiring'] = [
                'quantity' => 1.00,
                'unit' => 'meter'
            ];
            $factors['plumbing pipes'] = [
                'quantity' => 0.35,
                'unit' => 'meter'
            ];
        }

        $materialLookup = [];

        foreach ($databaseMaterials as $material) {
            $key = strtolower(trim($material['material_name']));
            $materialLookup[$key] = $material;
        }

        $items = [];
        $materialTotal = 0.0;
        $missingRates = [];

        foreach ($factors as $name => $factor) {
            $material = $materialLookup[$name] ?? null;

            $quantity = round(
                (float)$area * $factor['quantity'],
                3
            );

            if (!$material) {
                $missingRates[] = ucfirst($name);

                $items[] = [
                    'id' => null,
                    'name' => ucfirst($name),
                    'category' => 'Unregistered',
                    'quantity' => $quantity,
                    'unit' => $factor['unit'],
                    'unitPrice' => null,
                    'total' => null,
                    'sourceName' => null,
                    'sourceUrl' => null,
                    'rateDate' => null,
                    'verificationStatus' => null
                ];

                continue;
            }

            $price = $material['unit_price'] !== null
                ? (float)$material['unit_price']
                : null;

            $total = $price !== null
                ? round($quantity * $price, 2)
                : null;

            if ($total !== null) {
                $materialTotal += $total;
            } else {
                $missingRates[] = $material['material_name'];
            }

            $items[] = [
                'id' => (int)$material['id'],
                'name' => $material['material_name'],
                'category' => $material['category'],
                'quantity' => $quantity,
                'unit' => $material['unit'],
                'unitPrice' => $price,
                'total' => $total,
                'sourceName' => $material['source_name'],
                'sourceUrl' => $material['source_url'],
                'rateDate' => $material['rate_date'],
                'verificationStatus' => $material['verification_status']
            ];
        }

        $missingRates = array_values(array_unique($missingRates));
        $materialTotal = round($materialTotal, 2);

        sendJson(200, [
            'success' => true,
            'message' => 'Construction estimate calculated.',
            'estimate' => [
                'city' => $city,
                'coveredArea' => (float)$area,
                'floors' => (int)$floors,
                'constructionType' => $type,
                'currency' => 'PKR',
                'materialCost' => $materialTotal,
                'missingRates' => $missingRates,
                'isComplete' => count($missingRates) === 0,
                'items' => $items
            ],
            'disclaimer' => 'Planning estimate only. Actual quantities and costs depend on architectural drawings, structural design, site conditions and current market rates.'
        ]);
    }

    header('Allow: GET, POST');

    sendJson(405, [
        'success' => false,
        'message' => 'Method not allowed.'
    ]);

} catch (PDOException $e) {
    error_log('Estimator database error: ' . $e->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'Estimator database operation failed.'
    ]);

} catch (Throwable $e) {
    error_log('Estimator API error: ' . $e->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'An unexpected estimator error occurred.'
    ]);
}