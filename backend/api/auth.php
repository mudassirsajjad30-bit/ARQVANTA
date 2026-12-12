<?php
declare(strict_types=1);

require_once __DIR__ . '/common.php';
require_once __DIR__ . '/../config/database.php';

$cookieSecure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $cookieSecure,
    'httponly' => true,
    'samesite' => 'Lax'
]);

session_start();

$method = $_SERVER['REQUEST_METHOD'];
$input = getJsonInput();

if ($method !== 'POST') {
    sendJson(405, [
        'success' => false,
        'message' => 'Only POST requests are allowed.'
    ]);
}

$action = $input['action'] ?? '';

try {
    $pdo = getDatabaseConnection();

    // SIGNUP
    if ($action === 'signup') {
        $fullName = trim($input['fullName'] ?? '');
        $email = strtolower(trim($input['email'] ?? ''));
        $phone = trim($input['phone'] ?? '');
        $password = $input['password'] ?? '';

        if ($fullName === '' || $email === '' || $password === '') {
            sendJson(422, [
                'success' => false,
                'message' => 'Name, email and password are required.'
            ]);
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJson(422, [
                'success' => false,
                'message' => 'Please enter a valid email address.'
            ]);
        }

        if (strlen($password) < 8) {
            sendJson(422, [
                'success' => false,
                'message' => 'Password must contain at least 8 characters.'
            ]);
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);

        $statement = $pdo->prepare(
            'INSERT INTO users (full_name, email, phone, password_hash)
             VALUES (:full_name, :email, :phone, :password_hash)
             RETURNING id, full_name, email'
        );

        $statement->execute([
            'full_name' => $fullName,
            'email' => $email,
            'phone' => $phone !== '' ? $phone : null,
            'password_hash' => $passwordHash
        ]);

        $user = $statement->fetch();

        sendJson(201, [
            'success' => true,
            'message' => 'Account created successfully. Please log in.',
            'user' => $user
        ]);
    }

    // LOGIN
    if ($action === 'login') {
        $email = strtolower(trim($input['email'] ?? ''));
        $password = $input['password'] ?? '';

        if ($email === '' || $password === '') {
            sendJson(422, [
                'success' => false,
                'message' => 'Email and password are required.'
            ]);
        }

        $statement = $pdo->prepare(
            'SELECT id, full_name, email, password_hash
             FROM users
             WHERE email = :email
             LIMIT 1'
        );

        $statement->execute(['email' => $email]);
        $user = $statement->fetch();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            sendJson(401, [
                'success' => false,
                'message' => 'Invalid email or password.'
            ]);
        }

        session_regenerate_id(true);
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['user_name'] = $user['full_name'];

        unset($user['password_hash']);

        sendJson(200, [
            'success' => true,
            'message' => 'Login successful.',
            'user' => $user
        ]);
    }

    // CURRENT USER
    if ($action === 'me') {
        if (empty($_SESSION['user_id'])) {
            sendJson(401, [
                'success' => false,
                'message' => 'You are not logged in.'
            ]);
        }

        $statement = $pdo->prepare(
            'SELECT id, full_name, email
             FROM users
             WHERE id = :id'
        );

        $statement->execute(['id' => $_SESSION['user_id']]);
        $user = $statement->fetch();

        if (!$user) {
            $_SESSION = [];
            session_destroy();

            sendJson(401, [
                'success' => false,
                'message' => 'User account not found.'
            ]);
        }

        sendJson(200, [
            'success' => true,
            'message' => 'User session is active.',
            'user' => $user
        ]);
    }

    // LOGOUT
    if ($action === 'logout') {
        $_SESSION = [];

        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();

            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'domain' => $params['domain'],
                'secure' => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => 'Lax'
            ]);
        }

        session_destroy();

        sendJson(200, [
            'success' => true,
            'message' => 'Logged out successfully.'
        ]);
    }

    sendJson(400, [
        'success' => false,
        'message' => 'Invalid action.'
    ]);

} catch (PDOException $error) {
    error_log($error->getMessage());

    if ($error->getCode() === '23505') {
        sendJson(409, [
            'success' => false,
            'message' => 'This email is already registered.'
        ]);
    }

    sendJson(500, [
        'success' => false,
        'message' => 'A database error occurred.'
    ]);

} catch (Throwable $error) {
    error_log($error->getMessage());

    sendJson(500, [
        'success' => false,
        'message' => 'An unexpected server error occurred.'
    ]);
}