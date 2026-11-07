<?php

declare(strict_types=1);

namespace Graficon\GaitCrypto;

require_once __DIR__ . '/KeyProvider.php';
require_once __DIR__ . '/CryptoException.php';
require_once __DIR__ . '/Validation.php';

final class FileKeyProvider implements KeyProvider
{
    /** @var array<string, string> */
    private array $paths;
    private string $activeKeyId;

    /** @param array<string, string> $paths Explicit key ID to absolute file path mapping. */
    public function __construct(string $activeKeyId, array $paths)
    {
        Validation::keyId($activeKeyId);
        foreach ($paths as $id => $path) {
            if (!is_string($id) || !is_string($path) || $path === '') {
                throw new CryptoException('Invalid key configuration.');
            }
            Validation::keyId($id);
            if (!preg_match('~\A(?:/|[A-Za-z]:[\\\\/]|\\\\\\\\)~', $path)) {
                throw new CryptoException('Key path must be absolute.');
            }
        }
        if (!array_key_exists($activeKeyId, $paths)) {
            throw new CryptoException('Active key is not configured.');
        }
        $this->activeKeyId = $activeKeyId;
        $this->paths = $paths;
    }

    public function activeKeyId(): string
    {
        return $this->activeKeyId;
    }

    public function getKey(string $keyId): string
    {
        Validation::keyId($keyId);
        if (!array_key_exists($keyId, $this->paths)) {
            throw new CryptoException('Key identifier is not configured.');
        }

        set_error_handler(static function (): bool {
            return true;
        });
        try {
            if (!is_file($this->paths[$keyId])) {
                throw new CryptoException('Unable to read key file.');
            }
            $handle = fopen($this->paths[$keyId], 'rb');
            if ($handle === false) {
                throw new CryptoException('Unable to read key file.');
            }
            try {
                $key = '';
                while (strlen($key) < 33 && !feof($handle)) {
                    $chunk = fread($handle, 33 - strlen($key));
                    if ($chunk === false || $chunk === '') {
                        if ($chunk === false || !feof($handle)) {
                            throw new CryptoException('Unable to read key file.');
                        }
                        break;
                    }
                    $key .= $chunk;
                }
            } finally {
                fclose($handle);
            }
        } finally {
            restore_error_handler();
        }

        Validation::key($key);
        return $key;
    }
}
