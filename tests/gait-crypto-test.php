<?php

declare(strict_types=1);

use Graficon\GaitCrypto\CryptoException;
use Graficon\GaitCrypto\Envelope;
use Graficon\GaitCrypto\FileKeyProvider;
use Graficon\GaitCrypto\GaitPasswordCrypto;
use Graficon\GaitCrypto\KeyProvider;

require_once __DIR__ . '/../api/gait-crypto/GaitPasswordCrypto.php';
require_once __DIR__ . '/../api/gait-crypto/FileKeyProvider.php';

final class SyntheticKeys implements KeyProvider
{
    public function activeKeyId(): string
    {
        return 'active';
    }

    public function getKey(string $keyId): string
    {
        if ($keyId === 'active' || $keyId === 'old') {
            return str_repeat('T', 32);
        }
        throw new CryptoException('Key identifier is not configured.');
    }
}

$passed = 0;
$failed = 0;

function check(string $name, callable $test): void
{
    global $passed, $failed;
    try {
        $test();
        $passed++;
        echo "PASS: {$name}\n";
    } catch (Throwable $exception) {
        $failed++;
        echo "FAIL: {$name} (" . get_class($exception) . ")\n";
    }
}

function expect(bool $condition): void
{
    if (!$condition) {
        throw new RuntimeException('Assertion failed.');
    }
}

function expectCryptoError(callable $operation): void
{
    try {
        $operation();
    } catch (CryptoException $exception) {
        return;
    }
    throw new RuntimeException('Expected CryptoException.');
}

function flipByte(string $data, int $offset): string
{
    $data[$offset] = chr(ord($data[$offset]) ^ 1);
    return $data;
}

$crypto = new GaitPasswordCrypto(new SyntheticKeys());

if (in_array('--no-sodium', $argv, true)) {
    check('missing Sodium fails closed', static function () use ($crypto): void {
        expect(!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt'));
        expectCryptoError(static function () use ($crypto): void {
            $crypto->encrypt('synthetic', 1);
        });
        expectCryptoError(static function () use ($crypto): void {
            $crypto->decrypt('synthetic plaintext', 1);
        });
    });
    exit($failed === 0 ? 0 : 1);
}

if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')) {
    fwrite(STDERR, "Sodium is required for the full test suite.\n");
    exit(1);
}

$password = "synthetic \0 password \xC5\x82";
$encrypted = $crypto->encrypt($password, 42);
$parts = Envelope::decode($encrypted);
$nonceOffset = 5 + strlen($parts['key_id']);
$cipherOffset = $nonceOffset + Envelope::NONCE_BYTES;

check('round trip preserves binary and UTF-8 bytes', static function () use ($crypto, $password, $encrypted): void {
    expect($crypto->decrypt($encrypted, 42) === $password);
});
check('random nonce produces different envelopes', static function () use ($crypto, $password, $encrypted): void {
    $second = $crypto->encrypt($password, 42);
    expect($encrypted !== $second);
    expect(Envelope::decode($encrypted)['nonce'] !== Envelope::decode($second)['nonce']);
});
check('ciphertext alteration is rejected', static function () use ($crypto, $encrypted, $cipherOffset): void {
    expectCryptoError(static function () use ($crypto, $encrypted, $cipherOffset): void {
        $crypto->decrypt(flipByte($encrypted, $cipherOffset), 42);
    });
});
check('nonce alteration is rejected', static function () use ($crypto, $encrypted, $nonceOffset): void {
    expectCryptoError(static function () use ($crypto, $encrypted, $nonceOffset): void {
        $crypto->decrypt(flipByte($encrypted, $nonceOffset), 42);
    });
});
check('tag alteration is rejected', static function () use ($crypto, $encrypted): void {
    expectCryptoError(static function () use ($crypto, $encrypted): void {
        $crypto->decrypt(flipByte($encrypted, strlen($encrypted) - 1), 42);
    });
});
check('other user is rejected', static function () use ($crypto, $encrypted): void {
    expectCryptoError(static function () use ($crypto, $encrypted): void {
        $crypto->decrypt($encrypted, 43);
    });
});
check('unknown version is rejected', static function () use ($crypto, $encrypted): void {
    expectCryptoError(static function () use ($crypto, $encrypted): void {
        $crypto->decrypt(substr_replace($encrypted, chr(2), 3, 1), 42);
    });
});
check('unknown key ID is rejected', static function () use ($crypto, $encrypted, $parts): void {
    $modified = Envelope::encode('unknown', $parts['nonce'], $parts['ciphertext']);
    expectCryptoError(static function () use ($crypto, $modified): void {
        $crypto->decrypt($modified, 42);
    });
});
check('key ID is authenticated even when keys match', static function () use ($crypto, $parts): void {
    $modified = Envelope::encode('old', $parts['nonce'], $parts['ciphertext']);
    expectCryptoError(static function () use ($crypto, $modified): void {
        $crypto->decrypt($modified, 42);
    });
});
check('older key decrypts and active ID is used for encryption', static function () use ($crypto): void {
    $oldProvider = new class implements KeyProvider {
        public function activeKeyId(): string { return 'old'; }
        public function getKey(string $keyId): string { return str_repeat('T', 32); }
    };
    $oldCrypto = new GaitPasswordCrypto($oldProvider);
    $oldEnvelope = $oldCrypto->encrypt('synthetic', 42);
    expect($crypto->inspect($oldEnvelope)['key_id'] === 'old');
    expect($crypto->decrypt($oldEnvelope, 42) === 'synthetic');
    expect($crypto->inspect($crypto->encrypt('synthetic', 42))['key_id'] === 'active');
});
check('wrong key and invalid injected key are rejected', static function () use ($encrypted): void {
    foreach ([str_repeat('X', 32), str_repeat('X', 31)] as $key) {
        $provider = new class($key) implements KeyProvider {
            private string $key;
            public function __construct(string $key) { $this->key = $key; }
            public function activeKeyId(): string { return 'active'; }
            public function getKey(string $keyId): string { return $this->key; }
        };
        $crypto = new GaitPasswordCrypto($provider);
        expectCryptoError(static function () use ($crypto, $encrypted): void {
            $crypto->decrypt($encrypted, 42);
        });
    }
});
check('inspect returns only structural metadata', static function () use ($crypto, $encrypted): void {
    expect($crypto->inspect($encrypted) === ['version' => 1, 'key_id' => 'active']);
});
check('invalid inputs do not become plaintext', static function () use ($crypto): void {
    foreach (['', 'synthetic plaintext', "GCT\x01\x00"] as $input) {
        expectCryptoError(static function () use ($crypto, $input): void {
            $crypto->decrypt($input, 42);
        });
        expectCryptoError(static function () use ($crypto, $input): void {
            $crypto->inspect($input);
        });
    }
    foreach ([0, -1] as $userId) {
        expectCryptoError(static function () use ($crypto, $userId): void {
            $crypto->encrypt('synthetic', $userId);
        });
    }
    foreach (['', str_repeat('x', 4097)] as $input) {
        expectCryptoError(static function () use ($crypto, $input): void {
            $crypto->encrypt($input, 42);
        });
    }
});
check('maximum password length round trips', static function () use ($crypto): void {
    $password = str_repeat('x', 4096);
    expect($crypto->decrypt($crypto->encrypt($password, 1), 1) === $password);
});
check('truncated and oversized envelopes are rejected', static function () use ($crypto, $encrypted): void {
    for ($i = 0; $i < 5 + 6 + Envelope::NONCE_BYTES + Envelope::TAG_BYTES + 1; $i++) {
        expectCryptoError(static function () use ($crypto, $encrypted, $i): void {
            $crypto->inspect(substr($encrypted, 0, $i));
        });
    }
    expectCryptoError(static function () use ($crypto, $encrypted): void {
        $crypto->inspect($encrypted . str_repeat('x', 4097));
    });
});
check('missing key file fails closed', static function (): void {
    $missing = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'graficon-missing-' . bin2hex(random_bytes(16));
    $provider = new FileKeyProvider('active', ['active' => $missing]);
    expectCryptoError(static function () use ($provider): void {
        $provider->getKey('active');
    });
    expect(!file_exists($missing));
});
check('file provider validates length and key allowlist', static function (): void {
    $path = tempnam(sys_get_temp_dir(), 'gait-test-');
    if ($path === false) {
        throw new RuntimeException('Unable to create synthetic test file.');
    }
    try {
        $provider = new FileKeyProvider('active', ['active' => $path, 'old' => $path]);
        expect(file_put_contents($path, str_repeat('T', 31)) === 31);
        expectCryptoError(static function () use ($provider): void {
            $provider->getKey('active');
        });
        expect(file_put_contents($path, str_repeat('T', 33)) === 33);
        expectCryptoError(static function () use ($provider): void {
            $provider->getKey('active');
        });
        expect(file_put_contents($path, str_repeat('T', 32)) === 32);
        expect($provider->activeKeyId() === 'active');
        expect($provider->getKey('active') === str_repeat('T', 32));
        expect($provider->getKey('old') === str_repeat('T', 32));
        expectCryptoError(static function () use ($provider): void {
            $provider->getKey('unknown');
        });
    } finally {
        if (!unlink($path)) {
            throw new RuntimeException('Unable to remove synthetic test file.');
        }
    }
});
check('file provider rejects invalid configuration', static function (): void {
    foreach ([
        static function (): void { new FileKeyProvider('active', []); },
        static function (): void { new FileKeyProvider('../key', ['../key' => '/tmp/key']); },
        static function (): void { new FileKeyProvider('active', ['active' => 'relative.key']); },
    ] as $invalid) {
        expectCryptoError($invalid);
    }
});

echo "Tests: {$passed} passed, {$failed} failed.\n";
exit($failed === 0 ? 0 : 1);
