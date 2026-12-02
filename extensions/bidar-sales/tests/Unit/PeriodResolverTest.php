<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use DateTimeImmutable;
use DateTimeZone;
use Espo\Modules\BidarSales\Support\PeriodResolver;
use PHPUnit\Framework\TestCase;

final class PeriodResolverTest extends TestCase
{
    public function testCurrentJalaliYearCoversFromFarvardinThroughEndOfEsfand(): void
    {
        $now = new DateTimeImmutable('2026-11-30 12:00:00', new DateTimeZone('Asia/Tehran'));
        $range = (new PeriodResolver())->resolve('current_year', $now);
        self::assertSame('2026-03-21 00:00:00', $range['dateFrom']);
        self::assertSame('2027-03-20 23:59:59', $range['dateTo']);
    }
}
