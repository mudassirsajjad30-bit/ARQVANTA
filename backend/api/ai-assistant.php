<?php
declare(strict_types=1);

require_once __DIR__ . '/common.php';

/*
|--------------------------------------------------------------------------
| ARQVANTA AI - LIVE + DEMO FALLBACK
|--------------------------------------------------------------------------
*/

function buildDemoConstructionPlan(string $message): ?string
{
    $isPlanRequest = preg_match('/\b(?:construction|building|house|home)\s+plan\b/i', $message) === 1 ||
        (
            preg_match('/\bplan\b/i', $message) === 1 &&
            preg_match('/\b(?:build|construct|construction|house|home|plot)\b/i', $message) === 1
        );

    if (!$isPlanRequest) {
        return null;
    }

    $plotSize = 'Not specified';
    if (preg_match('/\b(3|three|5|five|10|ten)\s*[- ]?\s*marla\b/i', $message, $matches) === 1) {
        $plotNumber = [
            'three' => '3',
            'five' => '5',
            'ten' => '10'
        ][strtolower($matches[1])] ?? $matches[1];
        $plotSize = $plotNumber . ' Marla';
    } elseif (preg_match('/\b(?:1|one)\s*[- ]?\s*kanal\b/i', $message) === 1) {
        $plotSize = '1 Kanal';
    }

    $city = 'Not specified';
    $knownCities = [
        'Dera Ismail Khan',
        'Dera Ghazi Khan',
        'Rahim Yar Khan',
        'Wah Cantt',
        'Muzaffarabad',
        'Rawalpindi',
        'Faisalabad',
        'Gujranwala',
        'Bahawalpur',
        'Abbottabad',
        'Islamabad',
        'Peshawar',
        'Sargodha',
        'Sheikhupura',
        'Hyderabad',
        'Sialkot',
        'Karachi',
        'Lahore',
        'Quetta',
        'Multan',
        'Mardan',
        'Taxila',
        'Mirpur',
        'Sukkur',
        'Gujrat',
        'Jhelum',
        'Murree',
        'Okara'
    ];

    foreach ($knownCities as $knownCity) {
        if (preg_match('/\b' . preg_quote($knownCity, '/') . '\b/i', $message) === 1) {
            $city = $knownCity;
            break;
        }
    }

    if (
        $city === 'Not specified' &&
        preg_match('/\bcity\s*(?:is|:|=)\s*([A-Za-z][A-Za-z\'-]*(?:\s+[A-Za-z][A-Za-z\'-]*)?)/i', $message, $matches) === 1
    ) {
        $city = trim($matches[1]);
        $city = preg_replace('/\s+(?:and|for|with|on|to|please|give|prepare|build|construct|plan)\b.*$/i', '', $city) ?: $city;
        $city = ucwords($city);
    }

    if (
        $city === 'Not specified' &&
        preg_match('/\bin\s+([A-Za-z][A-Za-z\'-]*(?:\s+[A-Za-z][A-Za-z\'-]*)?)/i', $message, $matches) === 1
    ) {
        $cityCandidate = preg_split(
            '/\s+(?:and|for|with|on|to|please|give|prepare|build|construct|plan|house|home|plot|style|design|luxury|standard)\b/i',
            $matches[1],
            2
        )[0];
        $cityCandidate = trim($cityCandidate);
        $genericLocations = ['a', 'an', 'the', 'my', 'our', 'your', 'modern', 'traditional', 'contemporary', 'minimalist'];

        if ($cityCandidate !== '' && !in_array(strtolower($cityCandidate), $genericLocations, true)) {
            $city = ucwords($cityCandidate);
        }
    }

    $constructionLevel = 'Not specified';
    if (preg_match('/\b(?:luxury|luxurious|premium|high[- ]end)\b/i', $message) === 1) {
        $constructionLevel = 'Luxury';
    } elseif (preg_match('/\b(?:standard|basic|economical|economy|budget[- ]friendly)\b/i', $message) === 1) {
        $constructionLevel = 'Standard';
    }

    $floors = 'Not specified';
    if (preg_match('/\b(?:g\s*\+\s*2|ground\s*(?:\+|and)\s*(?:2|second)\s*(?:floors?)?|ground\s*(?:\+|and)\s*first\s*(?:\+|and)\s*second)\b/i', $message) === 1) {
        $floors = '3 floors (Ground + 2)';
    } elseif (preg_match('/\b(?:g\s*\+\s*1|ground\s*(?:\+|and)\s*(?:1|first)(?:\s+floor)?)\b/i', $message) === 1) {
        $floors = '2 floors (Ground + First)';
    } elseif (preg_match('/\b(\d+|one|two|three|four|five)\s*[- ]?(?:floors?|storeys?|stories?)\b/i', $message, $matches) === 1) {
        $floorNumber = [
            'one' => '1',
            'two' => '2',
            'three' => '3',
            'four' => '4',
            'five' => '5'
        ][strtolower($matches[1])] ?? $matches[1];
        $floors = $floorNumber . ' floors';
    } elseif (preg_match('/\b(double|triple)[- ]storey\b/i', $message, $matches) === 1) {
        $floors = strtolower($matches[1]) === 'double' ? '2 floors' : '3 floors';
    }

    $missingInformation = [];
    if ($plotSize === 'Not specified') {
        $missingInformation[] = 'Plot size and exact frontage/depth dimensions.';
    }
    if ($city === 'Not specified') {
        $missingInformation[] = 'City and housing society or local authority.';
    }
    if ($constructionLevel === 'Not specified') {
        $missingInformation[] = 'Whether the intended finish level is luxury or standard.';
    }
    if ($floors === 'Not specified') {
        $missingInformation[] = 'Number of floors and covered area for each floor.';
    }
    $missingInformation[] = 'Room requirements, site orientation, utility connections, soil investigation, and applicable approvals.';
    $missingInformation[] = 'Approved architectural/structural drawings and current itemized local quotations before preparing a budget.';

    return "DEMO MODE — NOT LIVE AI\n\n"
        . "PRELIMINARY CONSTRUCTION PLAN\n\n"
        . "1. Project overview\n"
        . "- Plot size: {$plotSize}\n"
        . "- City: {$city}\n"
        . "- Construction level: {$constructionLevel}\n"
        . "- Floors: {$floors}\n"
        . "This is an early planning outline, not a construction drawing, quote, or engineering approval.\n\n"
        . "2. Planning and architectural design\n"
        . "Arrange a boundary and level survey, confirm the applicable society/local bylaws and setbacks, then have an architect prepare a room brief, concept layout, elevations, and coordinated drawings. Review daylight, ventilation, privacy, access, and future maintenance before approval.\n\n"
        . "3. Foundation and structure\n"
        . "Obtain a site-specific soil investigation and have a qualified structural engineer design the foundation and structural system for the actual soil, loads, layout, and local requirements. Review and approve the engineering drawings before excavation or concrete work; no structural sizes or reinforcement are assumed here.\n\n"
        . "4. Brickwork and roofing\n"
        . "Set out walls and openings from the approved drawings, coordinate lintels and service routes, and inspect masonry as work progresses. Detail roof drainage and waterproofing for the selected design and verify these before finishes conceal the work.\n\n"
        . "5. Plumbing and electrical\n"
        . "Coordinate plumbing, drainage, electrical, data, and ventilation layouts before closing walls or slabs. Use appropriately qualified trades, and complete relevant pressure, drainage, electrical continuity, and safety checks before concealment and handover.\n\n"
        . "6. Interior and exterior finishing\n"
        . "Confirm a room-by-room finish schedule and samples. A luxury or standard scope affects selections and costs, but no specific products are assumed. Coordinate wet-area protection, exterior weatherproofing, lighting, joinery, and finish sequencing with the approved plans.\n\n"
        . "7. Budget planning\n"
        . "Prepare a measured bill of quantities from the approved drawings, then obtain current itemized material and labour quotations for {$city}. Separate structure, services, finishes, approvals, and site work; track changes and keep a contingency appropriate to the project. This demo provides no exact prices or quantities.\n\n"
        . "8. Important information still required\n"
        . "- " . implode("\n- ", $missingInformation);
}

function sendDemoReply(string $message): void
{
    $planReply = buildDemoConstructionPlan($message);
    if ($planReply !== null) {
        sendJson(200, [
            'success' => true,
            'reply' => $planReply,
            'mode' => 'demo'
        ]);
    }

    $text = strtolower($message);
    $reply = '';

    if (
        preg_match('/[\x{0600}-\x{06FF}]/u', $message) ||
        preg_match('/\b(kya|kaise|kitna|kitne|batao|chahiye|hai|karna)\b/u', $text)
    ) {
        if (
            str_contains($text, 'cost') ||
            str_contains($text, 'estimate') ||
            str_contains($text, 'budget') ||
            str_contains($text, 'price')
        ) {
            $reply = "Construction cost estimate banane ke liye mujhe ye details chahiye:\n\n";
            $reply .= "1. City aur housing society\n";
            $reply .= "2. Plot size (5 Marla, 10 Marla ya custom)\n";
            $reply .= "3. Covered area (square feet)\n";
            $reply .= "4. Floors ki tadaad\n";
            $reply .= "5. Grey structure ya complete finishing\n\n";
            $reply .= "In details ke baad main aapko materials, labour aur budget ka estimated breakdown samjha sakta hoon. Exact current rates verify karna zaroori hai.";
        } elseif (
            str_contains($text, 'brick') ||
            str_contains($text, 'cement') ||
            str_contains($text, 'material')
        ) {
            $reply = "Construction ke important materials mein cement, bricks, sand, crush, steel, blocks, plumbing aur electrical items shamil hain.\n\n";
            $reply .= "Accurate quantity nikalne ke liye plot dimensions, covered area, floors aur structural drawings ki details chahiye. Bina drawings ke quantities sirf preliminary estimates hongi.";
        } elseif (
            str_contains($text, 'timeline') ||
            str_contains($text, 'schedule') ||
            str_contains($text, 'stages')
        ) {
            $reply = "Typical house construction stages ye hain:\n\n";
            $reply .= "1. Planning and architectural design\n";
            $reply .= "2. Site preparation and excavation\n";
            $reply .= "3. Foundation and structure\n";
            $reply .= "4. Brickwork and roof slab\n";
            $reply .= "5. Plumbing and electrical work\n";
            $reply .= "6. Plaster, flooring and finishing\n";
            $reply .= "7. Painting, fixtures and final inspection\n\n";
            $reply .= "Actual duration project size, weather, labour aur approvals par depend karti hai.";
        } else {
            $reply = "Assalam-o-Alaikum! Main ARQVANTA ka Construction Assistant hoon.\n\n";
            $reply .= "Main aapko construction planning, plot measurements, material estimates, budgeting aur construction stages mein guide kar sakta hoon.\n\n";
            $reply .= "Apne project ka city, plot size aur construction requirement bata dein.";
        }
    } else {
        if (
            str_contains($text, 'cost') ||
            str_contains($text, 'estimate') ||
            str_contains($text, 'budget') ||
            str_contains($text, 'price')
        ) {
            $reply = "To prepare a construction cost estimate, please provide:\n\n";
            $reply .= "1. City and housing society\n";
            $reply .= "2. Plot size (5 Marla, 10 Marla, or custom)\n";
            $reply .= "3. Covered area in square feet\n";
            $reply .= "4. Number of floors\n";
            $reply .= "5. Grey structure or complete finishing\n\n";
            $reply .= "I can then prepare a preliminary material, labour, and budget breakdown. Exact current market rates should be verified locally.";
        } elseif (
            str_contains($text, 'brick') ||
            str_contains($text, 'cement') ||
            str_contains($text, 'material')
        ) {
            $reply = "Important construction materials include cement, bricks, sand, crush, steel, blocks, plumbing supplies, and electrical items.\n\n";
            $reply .= "For a useful quantity estimate, provide plot dimensions, covered area, number of floors, and structural drawings. Quantities without drawings are preliminary only.";
        } elseif (
            str_contains($text, 'timeline') ||
            str_contains($text, 'schedule') ||
            str_contains($text, 'stages')
        ) {
            $reply = "Typical construction stages:\n\n";
            $reply .= "1. Planning and architectural design\n";
            $reply .= "2. Site preparation and excavation\n";
            $reply .= "3. Foundation and structural work\n";
            $reply .= "4. Brickwork and roof slab\n";
            $reply .= "5. Plumbing and electrical work\n";
            $reply .= "6. Plaster, flooring, and finishing\n";
            $reply .= "7. Painting, fixtures, and final inspection\n\n";
            $reply .= "The actual timeline depends on project size, weather, labour availability, and approvals.";
        } else {
            $reply = "Welcome to ARQVANTA AI Assistant!\n\n";
            $reply .= "I can guide you with:\n";
            $reply .= "• Construction planning\n";
            $reply .= "• Material quantity estimates\n";
            $reply .= "• Project budgeting\n";
            $reply .= "• Construction timelines\n";
            $reply .= "• Pakistan plot measurements\n\n";
            $reply .= "Tell me your city, plot size, and construction requirement to get started.";
        }
    }

    sendJson(200, [
        'success' => true,
        'reply' => $reply,
        'mode' => 'demo'
    ]);
}

/*
|--------------------------------------------------------------------------
| REQUEST VALIDATION
|--------------------------------------------------------------------------
*/

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJson(405, [
        'success' => false,
        'error' => 'Only POST requests are allowed.'
    ]);
}

$input = getJsonInput();

$message = isset($input['message']) && is_string($input['message'])
    ? trim($input['message'])
    : '';

if ($message === '') {
    sendJson(400, [
        'success' => false,
        'error' => 'Please enter a message.'
    ]);
}

if (mb_strlen($message) > 3000) {
    sendJson(400, [
        'success' => false,
        'error' => 'Message is too long. Maximum 3000 characters.'
    ]);
}

/*
|--------------------------------------------------------------------------
| API CONFIGURATION
|--------------------------------------------------------------------------
*/

$apiKey = trim((string)getenv('OPENAI_API_KEY'));

if ($apiKey === '') {
    error_log('MS AI: API key unavailable. Using demo mode.');
    sendDemoReply($message);
}

if (!function_exists('curl_init')) {
    error_log('MS AI: PHP cURL unavailable. Using demo mode.');
    sendDemoReply($message);
}

$model = trim((string)(getenv('OPENAI_MODEL') ?: 'gpt-6.2-astra'));

$instructions = <<<PROMPT
You are ARQVANTA AI, a professional construction planning assistant specializing in Pakistan.

Help users with residential and commercial construction, material estimates, construction stages, budgets, labour and material costs, and Pakistan-specific measurements such as marla, kanal, square feet, and square yards.

Reply in the user's language. Use PKR for Pakistani currency. Explain calculations and assumptions, do not invent current market prices, and clearly label estimates when exact current prices are unavailable. Ask for missing plot dimensions when needed. Do not present estimates as professional structural engineering approval. Be polite, helpful, and professional.
PROMPT;

/*
|--------------------------------------------------------------------------
| OPENAI REQUEST
|--------------------------------------------------------------------------
*/

try {
    $jsonPayload = json_encode([
        'model' => $model,
        'instructions' => $instructions,
        'input' => $message,
        'max_output_tokens' => 800
    ], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
} catch (JsonException $error) {
    error_log('MS AI: Request encoding failed.');
    sendDemoReply($message);
}

$ch = curl_init('https://api.openai.com/v1/responses');

if ($ch === false) {
    sendDemoReply($message);
}

curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'Accept: application/json',
        'Authorization: Bearer ' . $apiKey
    ],
    CURLOPT_POSTFIELDS => $jsonPayload,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => 60,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_SSL_VERIFYHOST => 2
]);

$result = curl_exec($ch);
$httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlError = curl_error($ch);
$curlErrno = curl_errno($ch);

curl_close($ch);

if ($result === false) {
    error_log('MS AI network error: ' . $curlErrno . ' ' . $curlError);
    sendDemoReply($message);
}

/*
|--------------------------------------------------------------------------
| RESPONSE VALIDATION
|--------------------------------------------------------------------------
*/

try {
    $responseData = json_decode($result, true, 512, JSON_THROW_ON_ERROR);
} catch (JsonException $error) {
    error_log('MS AI: Invalid JSON response. HTTP ' . $httpCode);
    sendDemoReply($message);
}

if (!is_array($responseData)) {
    sendDemoReply($message);
}

/*
|--------------------------------------------------------------------------
| PROVIDER ERRORS - FALL BACK TO DEMO
|--------------------------------------------------------------------------
*/

if ($httpCode < 200 || $httpCode >= 300) {
    $errorInfo = is_array($responseData['error'] ?? null)
        ? $responseData['error']
        : [];

    $providerCode = is_string($errorInfo['code'] ?? null)
        ? $errorInfo['code']
        : 'unknown';

    error_log(
        'MS AI provider error: HTTP ' . $httpCode .
        ', code=' . $providerCode
    );

    sendDemoReply($message);
}

/*
|--------------------------------------------------------------------------
| EXTRACT LIVE AI TEXT
|--------------------------------------------------------------------------
*/

$reply = '';

foreach (($responseData['output'] ?? []) as $item) {
    if (!is_array($item) || ($item['type'] ?? '') !== 'message') {
        continue;
    }

    foreach (($item['content'] ?? []) as $content) {
        if (
            is_array($content) &&
            ($content['type'] ?? '') === 'output_text' &&
            is_string($content['text'] ?? null)
        ) {
            $reply .= $content['text'];
        }
    }
}

$reply = trim($reply);

if ($reply === '') {
    sendDemoReply($message);
}

/*
|--------------------------------------------------------------------------
| SUCCESSFUL LIVE RESPONSE
|--------------------------------------------------------------------------
*/

sendJson(200, [
    'success' => true,
    'reply' => $reply,
    'mode' => 'live'
]);
