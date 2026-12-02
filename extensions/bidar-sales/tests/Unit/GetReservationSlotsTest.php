<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\GetReservationSlots;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class GetReservationSlotsTest extends TestCase
{
    public function testDeniesAvailabilityRequestsWithoutReadPermission(): void
    {
        $user = $this->createMock(User::class);
        $acl = $this->createMock(Acl::class);
        $acl->expects(self::once())->method('checkScope')->with('BidarReservationCalendar', 'read')->willReturn(false);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::never())->method('getEntityById');
        $request = $this->createMock(Request::class);

        $this->expectException(Forbidden::class);
        (new GetReservationSlots($manager, $acl, $user))->process($request);
    }
}
