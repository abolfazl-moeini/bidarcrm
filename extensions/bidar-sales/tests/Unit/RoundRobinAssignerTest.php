<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\RoundRobinAssigner;
use PHPUnit\Framework\TestCase;

final class RoundRobinAssignerTest extends TestCase
{
    public function testAssignsUsersInOrderAndWrapsAfterTheLastAssignee(): void
    {
        $assigner = new RoundRobinAssigner();

        $this->assertSame('user-b', $assigner->next(['user-a', 'user-b', 'user-c'], 'user-a'));
        $this->assertSame('user-c', $assigner->next(['user-a', 'user-b', 'user-c'], 'user-b'));
        $this->assertSame('user-a', $assigner->next(['user-a', 'user-b', 'user-c'], 'user-c'));
    }

    public function testStartsAtFirstValidUserWhenPointerIsMissingOrNoLongerConfigured(): void
    {
        $assigner = new RoundRobinAssigner();

        $this->assertSame('user-a', $assigner->next(['user-a', 'user-b'], null));
        $this->assertSame('user-a', $assigner->next(['user-a', 'user-b'], 'removed-user'));
        $this->assertNull($assigner->next([], 'user-a'));
    }
}
