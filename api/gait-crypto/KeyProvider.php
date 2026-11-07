<?php

declare(strict_types=1);

namespace Graficon\GaitCrypto;

interface KeyProvider
{
    public function activeKeyId(): string;

    public function getKey(string $keyId): string;
}
