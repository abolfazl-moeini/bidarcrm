<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use DateTimeImmutable;
use DateTimeZone;

/** Enforces calendar booking intervals using the CRM's Tehran business timezone. */
final class ReservationService
{
    /** @param list<array{startAt?: mixed, endAt?: mixed, bufferBeforeMinutes?: mixed, bufferAfterMinutes?: mixed}> $reservations @return list<string> */
    public function availableSlots(string $date, string $startTime, string $endTime, int $durationMinutes, int $bufferBeforeMinutes, int $bufferAfterMinutes, array $reservations): array
    {
        $timezone = new DateTimeZone('Asia/Tehran');
        $day = DateTimeImmutable::createFromFormat('!Y-m-d', $date, $timezone);
        if ($day === false || $day->format('Y-m-d') !== $date) throw new \DomainException('Availability date is invalid.');
        if (preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $startTime) !== 1 || preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $endTime) !== 1) throw new \DomainException('Availability times must use HH:MM.');
        if ($durationMinutes < 5 || $durationMinutes > 480 || $bufferBeforeMinutes < 0 || $bufferAfterMinutes < 0 || $bufferBeforeMinutes > 480 || $bufferAfterMinutes > 480) throw new \DomainException('Availability duration or buffer is out of range.');
        $windowStart = $this->parse($date . ' ' . $startTime . ':00');
        $windowEnd = $this->parse($date . ' ' . $endTime . ':00');
        if ($windowEnd <= $windowStart) throw new \DomainException('Availability end must be after its start.');
        $slots = [];
        for ($cursor = $windowStart; $cursor->modify('+' . $durationMinutes . ' minutes') <= $windowEnd; $cursor = $cursor->modify('+' . $durationMinutes . ' minutes')) {
            $end = $cursor->modify('+' . $durationMinutes . ' minutes');
            try {
                $this->assertAvailable($cursor->format('Y-m-d H:i:s'), $end->format('Y-m-d H:i:s'), $reservations, $bufferBeforeMinutes, $bufferAfterMinutes);
                $slots[] = $cursor->format('Y-m-d H:i');
            } catch (\DomainException $exception) {
                if ($exception->getMessage() !== 'The selected reservation time is already occupied.') throw $exception;
            }
        }
        return $slots;
    }

    /** @param list<array{startAt?: mixed, endAt?: mixed, bufferBeforeMinutes?: mixed, bufferAfterMinutes?: mixed}> $reservations */
    public function assertAvailable(string $startAt, string $endAt, array $reservations, int $bufferBeforeMinutes = 0, int $bufferAfterMinutes = 0): void
    {
        $start = $this->parse($startAt);
        $end = $this->parse($endAt);
        if ($end <= $start) throw new \DomainException('Reservation end must be after its start.');
        if ($bufferBeforeMinutes < 0 || $bufferAfterMinutes < 0 || $bufferBeforeMinutes > 480 || $bufferAfterMinutes > 480) throw new \DomainException('Reservation buffers must be between zero and 480 minutes.');
        $start = $start->modify('-' . $bufferBeforeMinutes . ' minutes');
        $end = $end->modify('+' . $bufferAfterMinutes . ' minutes');

        foreach ($reservations as $reservation) {
            try {
                $existingStart = $this->parse((string) ($reservation['startAt'] ?? ''));
                $existingEnd = $this->parse((string) ($reservation['endAt'] ?? ''));
            } catch (\DomainException) {
                continue;
            }
            $before = filter_var($reservation['bufferBeforeMinutes'] ?? 0, FILTER_VALIDATE_INT);
            $after = filter_var($reservation['bufferAfterMinutes'] ?? 0, FILTER_VALIDATE_INT);
            if ($before === false || $after === false || $before < 0 || $after < 0 || $before > 480 || $after > 480) throw new \DomainException('Existing reservation buffer configuration is invalid.');
            $existingStart = $existingStart->modify('-' . $before . ' minutes');
            $existingEnd = $existingEnd->modify('+' . $after . ' minutes');
            if ($existingEnd > $existingStart && $start < $existingEnd && $end > $existingStart) {
                throw new \DomainException('The selected reservation time is already occupied.');
            }
        }
    }

    private function parse(string $value): DateTimeImmutable
    {
        try {
            return new DateTimeImmutable($value, new DateTimeZone('Asia/Tehran'));
        } catch (\Throwable) {
            throw new \DomainException('Reservation date and time are invalid.');
        }
    }
}
