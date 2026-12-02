<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\NotFound;
use Espo\Modules\BidarSales\Services\ReservationService;
use Espo\ORM\EntityManager;

final class GetPublicReservationSlots implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?ReservationService $service = null) {}

    public function process(Request $request): Response
    {
        $integration = $this->findActive((string) $request->getRouteParam('token'));
        $date = (string) $request->getQueryParam('date');
        $contactToken = trim((string) $request->getQueryParam('contactToken'));
        $rows = $this->entityManager?->getRDBRepository('BidarReservationCalendar')->where(['assignedUserId' => $integration->get('assignedUserId'), 'status' => 'Scheduled'])->find() ?? [];
        $reservations = [];
        foreach ($rows as $row) $reservations[] = ['startAt' => $row->get('startAt'), 'endAt' => $row->get('endAt'), 'bufferBeforeMinutes' => $row->get('bufferBeforeMinutes'), 'bufferAfterMinutes' => $row->get('bufferAfterMinutes')];
        try {
            $slots = ($this->service ?? new ReservationService())->availableSlots($date, (string) $integration->get('startTime'), (string) $integration->get('endTime'), (int) $integration->get('durationMinutes'), (int) $integration->get('bufferBeforeMinutes'), (int) $integration->get('bufferAfterMinutes'), $reservations);
        } catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        $contact = null;
        if ($contactToken !== '') {
            if (strlen($contactToken) !== 64 || !ctype_xdigit($contactToken)) throw new NotFound('Personal reservation link was not found.');
            $contactEntity = $this->entityManager?->getRDBRepository('Contact')->where(['reservationToken' => $contactToken])->findOne();
            if (!$contactEntity) throw new NotFound('Personal reservation link was not found.');
            $contact = ['id' => $contactEntity->getId(), 'name' => trim((string) $contactEntity->get('firstName') . ' ' . (string) $contactEntity->get('lastName')), 'phone' => (string) $contactEntity->get('phoneNumber')];
        }
        return ResponseComposer::json(['list' => $slots, 'durationMinutes' => (int) $integration->get('durationMinutes'), 'contact' => $contact]);
    }

    public function findActive(string $token): \Espo\ORM\Entity
    {
        if (!$this->entityManager || strlen($token) !== 64 || !ctype_xdigit($token)) throw new NotFound('Reservation calendar was not found.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarReservation');
        if (!$integration || !$integration->get('enabled') || !hash_equals((string) $integration->get('publicToken'), $token)) throw new NotFound('Reservation calendar was not found.');
        return $integration;
    }
}
