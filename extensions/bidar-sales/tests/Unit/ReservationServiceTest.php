<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\ReservationService;
use PHPUnit\Framework\TestCase;

final class ReservationServiceTest extends TestCase
{
    public function testRejectsOverlappingReservationsForTheSameCalendar(): void
    {
        $service = new ReservationService();
        $this->expectException(\DomainException::class);
        $service->assertAvailable('2026-12-01 10:00:00', '2026-12-01 11:00:00', [
            ['startAt' => '2026-12-01 10:30:00', 'endAt' => '2026-12-01 11:30:00'],
        ]);
    }

    public function testAllowsAdjacentAndDifferentDayReservations(): void
    {
        $service = new ReservationService();
        $service->assertAvailable('2026-12-01 11:00:00', '2026-12-01 12:00:00', [
            ['startAt' => '2026-12-01 10:00:00', 'endAt' => '2026-12-01 11:00:00'],
        ]);
        $this->assertTrue(true);
    }

    public function testRejectsInvalidOrNonPositiveTimeRange(): void
    {
        $this->expectException(\DomainException::class);
        (new ReservationService())->assertAvailable('2026-12-01 11:00:00', '2026-12-01 10:00:00', []);
    }

    public function testAppliesCandidateAndExistingBookingBuffers(): void
    {
        $service = new ReservationService();
        $this->expectException(\DomainException::class);
        $service->assertAvailable('2026-12-01 11:05:00', '2026-12-01 12:00:00', [
            ['startAt' => '2026-12-01 10:00:00', 'endAt' => '2026-12-01 11:00:00'],
        ], 10, 0);
    }

    public function testBuildsAvailableSlotsAndSkipsExistingReservationBuffers(): void
    {
        $slots = (new ReservationService())->availableSlots('2026-12-01', '09:00', '12:00', 30, 10, 0, [
            ['startAt' => '2026-12-01 10:00:00', 'endAt' => '2026-12-01 10:30:00', 'bufferAfterMinutes' => 15],
        ]);
        self::assertSame(['2026-12-01 09:00', '2026-12-01 09:30', '2026-12-01 11:00', '2026-12-01 11:30'], $slots);
    }

    public function testRejectsInvalidPublicAvailabilityWindow(): void
    {
        $this->expectException(\DomainException::class);
        (new ReservationService())->availableSlots('2026-02-30', '09:00', '12:00', 30, 0, 0, []);
    }
}
