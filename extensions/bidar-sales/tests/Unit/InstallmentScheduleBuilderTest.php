<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use DateTimeImmutable;
use DateTimeZone;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Espo\Modules\BidarSales\Services\InstallmentScheduleBuilder;

final class InstallmentScheduleBuilderTest extends TestCase
{
    public function testDistributesRemainderAndPreservesTotalAcrossDueDates(): void
    {
        $schedule = (new InstallmentScheduleBuilder())->build(100, 3, 30, new DateTimeImmutable('2026-12-01', new DateTimeZone('Asia/Tehran')));
        $this->assertSame([34, 33, 33], array_column($schedule, 'amount'));
        $this->assertSame(['2026-12-01', '2026-12-31', '2027-01-30'], array_column($schedule, 'dueDate'));
        $this->assertSame(100, array_sum(array_column($schedule, 'amount')));
    }

    public function testRejectsInvalidScheduleSettings(): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new InstallmentScheduleBuilder())->build(100, 0, 30, new DateTimeImmutable('2026-12-01'));
    }

    public function testRejectsMoreInstallmentsThanIntegerCurrencyUnits(): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new InstallmentScheduleBuilder())->build(2, 3, 30, new DateTimeImmutable('2026-12-01'));
    }
}
