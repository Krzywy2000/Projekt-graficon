<?php

declare(strict_types=1);

namespace Graficon\GaitCrypto;

require_once __DIR__ . '/CryptoException.php';
require_once __DIR__ . '/Validation.php';

final class Envelope
{
    public const VERSION = 1;
    public const NONCE_BYTES = 24;
    public const TAG_BYTES = 16;
    private const MAGIC = 'GCT';
    private const MAX_CIPHERTEXT_BYTES = 4096 + self::TAG_BYTES;

    public static function encode(string $keyId, string $nonce, string $ciphertext): string
    {
        Validation::keyId($keyId);
        if (strlen($nonce) !== self::NONCE_BYTES
            || strlen($ciphertext) <= self::TAG_BYTES
            || strlen($ciphertext) > self::MAX_CIPHERTEXT_BYTES) {
            throw new CryptoException('Invalid envelope fields.');
        }
        return self::MAGIC . chr(self::VERSION) . chr(strlen($keyId)) . $keyId . $nonce . $ciphertext;
    }

    /** @return array{version: int, key_id: string, nonce: string, ciphertext: string} */
    public static function decode(string $envelope): array
    {
        $length = strlen($envelope);
        if ($length < 5 || substr($envelope, 0, 3) !== self::MAGIC) {
            throw new CryptoException('Invalid envelope format.');
        }
        $version = ord($envelope[3]);
        if ($version !== self::VERSION) {
            throw new CryptoException('Unsupported envelope version.');
        }
        $keyLength = ord($envelope[4]);
        if ($keyLength < 1 || $keyLength > 32
            || $length < 5 + $keyLength + self::NONCE_BYTES + self::TAG_BYTES + 1
            || $length > 5 + $keyLength + self::NONCE_BYTES + self::MAX_CIPHERTEXT_BYTES) {
            throw new CryptoException('Invalid envelope length.');
        }
        $keyId = substr($envelope, 5, $keyLength);
        Validation::keyId($keyId);
        return [
            'version' => $version,
            'key_id' => $keyId,
            'nonce' => substr($envelope, 5 + $keyLength, self::NONCE_BYTES),
            'ciphertext' => substr($envelope, 5 + $keyLength + self::NONCE_BYTES),
        ];
    }
}
