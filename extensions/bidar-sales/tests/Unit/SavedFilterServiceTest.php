<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use DateTimeImmutable;
use Espo\Modules\BidarSales\Services\SavedFilterService;
use PHPUnit\Framework\TestCase;

final class SavedFilterServiceTest extends TestCase
{
    public function testBuildsSafeAndOrConditionsWithDynamicDateBoundaries(): void
    {
        $service = new SavedFilterService();
        $now = new DateTimeImmutable('2026-11-30 12:00:00');

        $where = $service->buildWhere('Opportunity', 'OR', [
            ['field' => 'stage', 'operator' => 'equals', 'value' => 'Negotiation'],
            ['field' => 'createdAt', 'operator' => 'withinLastDays', 'days' => 7],
        ], $now);

        $this->assertSame('or', $where['type']);
        $this->assertSame(['type' => 'equals', 'attribute' => 'stage', 'value' => 'Negotiation'], $where['value'][0]);
        $this->assertSame(['type' => 'and', 'value' => [
            ['type' => 'greaterThanOrEquals', 'attribute' => 'createdAt', 'value' => '2026-11-23 12:00:00'],
            ['type' => 'lessThanOrEquals', 'attribute' => 'createdAt', 'value' => '2026-11-30 12:00:00'],
        ]], $where['value'][1]);
    }

    public function testRejectsFieldsAndOperatorsOutsideTheEntityAllowlist(): void
    {
        $service = new SavedFilterService();

        $this->expectException(\DomainException::class);
        $service->buildWhere('Contact', 'AND', [['field' => 'password', 'operator' => 'equals', 'value' => 'secret']]);
    }

    public function testSupportsDealProbabilitiesAndSetPresenceFilters(): void
    {
        $where = (new SavedFilterService())->buildWhere('Opportunity', 'AND', [
            ['field' => 'probability', 'operator' => 'greaterThan', 'value' => 50],
            ['field' => 'bidarLeadSourceId', 'operator' => 'isSet'],
            ['field' => 'tags', 'operator' => 'notEquals', 'value' => 'cold'],
        ]);
        self::assertSame('and', $where['type']);
        self::assertSame(['type' => 'greaterThan', 'attribute' => 'probability', 'value' => 50.0], $where['value'][0]);
        self::assertSame(['type' => 'notNull', 'attribute' => 'bidarLeadSourceId'], $where['value'][1]);
        self::assertSame(['type' => 'notEquals', 'attribute' => 'tags', 'value' => 'cold'], $where['value'][2]);
    }
}
