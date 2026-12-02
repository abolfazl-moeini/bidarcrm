<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

final class UserInvitationService
{
    public function generateCode(): string
    {
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }

    public function hashCode(string $code): string
    {
        return hash('sha256', $code);
    }

    public function verifyCode(string $code, string $expectedHash, int $expiresAt, ?int $now = null): bool
    {
        if (!preg_match('/^\d{6}$/', $code) || ($now ?? time()) >= $expiresAt) {
            return false;
        }

        return hash_equals($expectedHash, $this->hashCode($code));
    }
}
