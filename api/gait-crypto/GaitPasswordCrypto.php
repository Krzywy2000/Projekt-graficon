<?php

declare(strict_types=1);

namespace Graficon\GaitCrypto;

require_once __DIR__ . '/KeyProvider.php';
require_once __DIR__ . '/Envelope.php';

final class GaitPasswordCrypto
{
    private KeyProvider $keys;

    public function __construct(KeyProvider $keys)
    {
        $this->keys = $keys;
    }

    public function encrypt(string $password, int $userId): string
    {
        self::requireSodium();
        Validation::password($password);
        Validation::userId($userId);
        $keyId = $this->keys->activeKeyId();
        Validation::keyId($keyId);
        $key = $this->keys->getKey($keyId);
        Validation::key($key);
        $nonce = random_bytes(Envelope::NONCE_BYTES);
        $ciphertext = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt(
            $password,
            self::aad(Envelope::VERSION, $keyId, $userId),
            $nonce,
            $key
        );
        return Envelope::encode($keyId, $nonce, $ciphertext);
    }

    public function decrypt(string $envelope, int $userId): string
    {
        self::requireSodium();
        Validation::userId($userId);
        $parts = Envelope::decode($envelope);
        $key = $this->keys->getKey($parts['key_id']);
        Validation::key($key);
        $password = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt(
            $parts['ciphertext'],
            self::aad($parts['version'], $parts['key_id'], $userId),
            $parts['nonce'],
            $key
        );
        if ($password === false) {
            throw new CryptoException('Unable to authenticate encrypted password.');
        }
        Validation::password($password);
        return $password;
    }

    /** Structural validation only; metadata is untrusted until decryption succeeds.
     * @return array{version: int, key_id: string}
     */
    public function inspect(string $envelope): array
    {
        $parts = Envelope::decode($envelope);
        return ['version' => $parts['version'], 'key_id' => $parts['key_id']];
    }

    private static function aad(int $version, string $keyId, int $userId): string
    {
        $id = (string) $userId;
        return "Graficon\0gait-password\0" . chr($version)
            . chr(strlen($keyId)) . $keyId . pack('N', strlen($id)) . $id;
    }

    private static function requireSodium(): void
    {
        if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')
            || !function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt')) {
            throw new CryptoException('Required Sodium functions are unavailable.');
        }
    }
}
