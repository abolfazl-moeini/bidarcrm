<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\LeadUndoConvertService;
use PHPUnit\Framework\TestCase;

final class LeadUndoConvertServiceTest extends TestCase
{
    private function service(): LeadUndoConvertService
    {
        return new LeadUndoConvertService();
    }

    private function record(string $id, int $createdAt, ?int $modifiedAt = null, string $stage = 'Prospecting'): array
    {
        return [
            'id' => $id,
            'createdAt' => $createdAt,
            'modifiedAt' => $modifiedAt ?? $createdAt,
            'modifiedById' => 'user-1',
            'createdById' => 'user-1',
            'stage' => $stage,
        ];
    }

    public function testAllowsUndoOfUntouchedConvertWithinWindow(): void
    {
        $now = 1_700_000_000;
        $plan = $this->service()->plan(
            ['status' => 'Converted', 'modifiedAt' => $now - 30],
            ['opportunity' => $this->record('opp-1', $now - 40), 'contact' => null, 'account' => null],
            $now
        );
        $this->assertTrue($plan['ok']);
        $this->assertSame(['opportunity' => true, 'contact' => false, 'account' => false], $plan['delete']);
    }

    public function testRefusesWhenLeadIsNotConverted(): void
    {
        $now = 1_700_000_000;
        $plan = $this->service()->plan(
            ['status' => 'New', 'modifiedAt' => $now - 10],
            ['opportunity' => null, 'contact' => null, 'account' => null],
            $now
        );
        $this->assertFalse($plan['ok']);
        $this->assertSame('lead-not-converted', $plan['reason']);
    }

    public function testRefusesWhenWindowExpired(): void
    {
        $now = 1_700_000_000;
        $plan = $this->service()->plan(
            ['status' => 'Converted', 'modifiedAt' => $now - 3600],
            ['opportunity' => $this->record('opp-1', $now - 3600), 'contact' => null, 'account' => null],
            $now
        );
        $this->assertFalse($plan['ok']);
        $this->assertSame('window-expired', $plan['reason']);
    }

    public function testRefusesWhenDealProgressedToClosed(): void
    {
        $now = 1_700_000_000;
        $plan = $this->service()->plan(
            ['status' => 'Converted', 'modifiedAt' => $now - 30],
            ['opportunity' => $this->record('opp-1', $now - 40, null, 'Closed Won'), 'contact' => null, 'account' => null],
            $now
        );
        $this->assertFalse($plan['ok']);
        $this->assertSame('deal-progressed', $plan['reason']);
    }

    public function testRefusesWhenCreatedRecordWasTouched(): void
    {
        $now = 1_700_000_000;
        $touched = $this->record('opp-1', $now - 50);
        $touched['modifiedAt'] = $now - 10;
        $touched['modifiedById'] = 'user-2';
        $plan = $this->service()->plan(
            ['status' => 'Converted', 'modifiedAt' => $now - 30],
            ['opportunity' => $touched, 'contact' => null, 'account' => null],
            $now
        );
        $this->assertFalse($plan['ok']);
        $this->assertSame('record-changed', $plan['reason']);
    }

    public function testAllowsUndoWhenNewRecordHasNullModifiedAtAndEmptyModifiedBy(): void
    {
        $now = 1_700_000_000;
        $untouched = [
            'id' => 'opp-2',
            'createdAt' => $now - 20,
            'modifiedAt' => 0,
            'modifiedById' => '',
            'createdById' => 'user-1',
            'stage' => 'Prospecting',
        ];
        $plan = $this->service()->plan(
            ['status' => 'Converted', 'modifiedAt' => $now - 20],
            ['opportunity' => $untouched, 'contact' => null, 'account' => null],
            $now
        );
        $this->assertTrue($plan['ok']);
        $this->assertSame(['opportunity' => true, 'contact' => false, 'account' => false], $plan['delete']);
    }
}
