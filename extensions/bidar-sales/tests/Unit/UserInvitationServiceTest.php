<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\UserInvitationService;
use PHPUnit\Framework\TestCase;

final class UserInvitationServiceTest extends TestCase
{
    public function testCodesAreSixDigitsAndOnlyTheirHashIsStored(): void
    {
        $service = new UserInvitationService();
        $code = $service->generateCode();
        self::assertMatchesRegularExpression('/^\d{6}$/', $code);
        self::assertNotSame($code, $service->hashCode($code));
        self::assertTrue($service->verifyCode($code, $service->hashCode($code), time() + 600));
    }

    public function testRejectsWrongAndExpiredCodes(): void
    {
        $service = new UserInvitationService();
        $hash = $service->hashCode('123456');
        self::assertFalse($service->verifyCode('000000', $hash, time() + 600));
        self::assertFalse($service->verifyCode('123456', $hash, time() - 1));
    }
}
