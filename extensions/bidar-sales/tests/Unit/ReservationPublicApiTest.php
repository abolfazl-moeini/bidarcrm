<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\GetPublicReservationSlots;
use Espo\Modules\BidarSales\Api\PostReservationSettings;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class ReservationPublicApiTest extends TestCase
{
    public function testPersonalReservationTokenUsesPasswordStorageAndCalendarHasContactRelation(): void
    {
        $root = dirname(__DIR__, 2);
        $contact = json_decode((string) file_get_contents($root . '/Resources/metadata/entityDefs/Contact.json'), true, 512, JSON_THROW_ON_ERROR);
        $reservation = json_decode((string) file_get_contents($root . '/Resources/metadata/entityDefs/BidarReservationCalendar.json'), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame('password', $contact['fields']['reservationToken']['type']);
        self::assertSame('Contact', $reservation['links']['contact']['entity']);
    }

    public function testPublicSlotLookupRejectsMalformedToken(): void
    {
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->with('token')->willReturn('short');
        $this->expectException(NotFound::class);
        (new GetPublicReservationSlots())->process($request);
    }

    public function testReservationSettingsRejectInvalidHoursBeforeResolvingAssignee(): void
    {
        $integration = $this->createMock(Entity::class);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('Integration', 'edit')->willReturn(true);
        $acl->method('checkEntityEdit')->with($integration)->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::once())->method('getEntityById')->with('Integration', 'BidarReservation')->willReturn($integration);
        $manager->expects(self::never())->method('saveEntity');
        $user = $this->createMock(User::class);
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) [
            'enabled' => true, 'durationMinutes' => 60, 'startTime' => '17:00', 'endTime' => '09:00',
            'bufferBeforeMinutes' => 0, 'bufferAfterMinutes' => 0,
        ]);
        $this->expectException(BadRequest::class);
        (new PostReservationSettings($manager, $acl, $user))->process($request);
    }
}
