<?php
declare(strict_types=1);

// XAMPP defaults: MySQL runs on localhost, user root, and usually has no password.
// Change these values if your XAMPP MySQL installation uses a password or another port.
const DB_HOST = '127.0.0.1';
const DB_PORT = '3306';
const DB_NAME = 'online_enrollment';
const DB_USER = 'root';
const DB_PASS = '';

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = 'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4';
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

function json_response(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function request_body(): array
{
    $raw = file_get_contents('php://input') ?: '';
    $body = json_decode($raw, true);
    return is_array($body) ? $body : $_POST;
}

function route_path(): string
{
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    // Works both at http://localhost/api/... and a XAMPP subfolder such as /OnlineEnrollment/api/...
    $path = preg_replace('#^.*?/api#', '', $path);
    return '/' . trim($path, '/');
}

function current_user(): ?array
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        session_start();
    }
    return $_SESSION['user'] ?? null;
}

function require_user(): array
{
    $user = current_user();
    if (!$user) {
        json_response(['message' => 'Please sign in first.'], 401);
    }
    return $user;
}

function require_admin(): array
{
    $user = require_user();
    if (($user['role'] ?? '') !== 'admin') {
        json_response(['message' => 'Administrator access is required.'], 403);
    }
    return $user;
}

function require_student(): array
{
    $user = require_user();
    if (($user['role'] ?? '') !== 'student') {
        json_response(['message' => 'Student access is required.'], 403);
    }
    return $user;
}
