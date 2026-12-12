<?php
declare(strict_types=1);

function getDatabaseConnection(): PDO
{
    $host = getenv('MSCONSTRUCTIONS_DB_HOST') ?: 'localhost';
    $port = getenv('MSCONSTRUCTIONS_DB_PORT') ?: '5432';
    $dbname = getenv('MSCONSTRUCTIONS_DB_NAME') ?: 'ms_constructions_db';
    $username = getenv('MSCONSTRUCTIONS_DB_USER') ?: 'postgres';
    $password = getenv('MSCONSTRUCTIONS_DB_PASSWORD');

    if ($password === false || $password === '') {
        throw new RuntimeException('Database password is not configured.');
    }

    $dsn = "pgsql:host={$host};port={$port};dbname={$dbname}";

    return new PDO($dsn, $username, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);
}