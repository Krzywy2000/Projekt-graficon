<?php

declare(strict_types=1);

namespace Graficon\GaitCrypto;

final class Validation
{
    public static function keyId(string $keyId): void
    {
        if (!preg_match('/\A[A-Za-z_][A-Za-z0-9_-]{0,31}\z/D', $keyId)) {
            throw new CryptoException('Invalid key identifier.');
        }
    }

    public static function key(string $key): void
    {
        if (strlen($key) !== 32) {
            throw new CryptoException('Invalid key length.');
        }
    }

    public static function userId(int $userId): void
    {
        if ($userId <= 0) {
            throw new CryptoException('Invalid user identifier.');
        }
    }

    public static function password(string $password): void
    {
        if ($password === '' || strlen($password) > 4096) {
            throw new CryptoException('Invalid password length.');
        }
    }
}
