<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\InstallmentSummaryService;
use PHPUnit\Framework\TestCase;

final class InstallmentSummaryServiceTest extends TestCase
{
    public function testSummarizesPaidAndRemainingBalances(): void
    {
        $summary = (new InstallmentSummaryService())->summarize([
            ['amount' => 300, 'status' => 'Paid'],
            ['amount' => 200, 'status' => 'Pending'],
            ['amount' => 100, 'status' => 'Cancelled'],
        ]);

        self::assertSame(['total' => 500, 'paid' => 300, 'remaining' => 200], $summary);
    }
}
