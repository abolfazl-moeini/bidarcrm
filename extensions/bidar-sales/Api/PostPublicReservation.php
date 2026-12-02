<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Modules\BidarSales\Services\ReservationService;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

final class PostPublicReservation implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?ReservationService $service = null) {}

    public function process(Request $request): Response
    {
        $integration = (new GetPublicReservationSlots($this->entityManager))->findActive((string) $request->getRouteParam('token'));
        $data = (array) $request->getParsedBody();
        $name = mb_substr(trim((string) ($data['name'] ?? '')), 0, 150);
        $phone = mb_substr(trim((string) ($data['phone'] ?? '')), 0, 60);
        $contactToken = trim((string) ($data['contactToken'] ?? ''));
        $contact = null;
        if ($contactToken !== '') {
            if (strlen($contactToken) !== 64 || !ctype_xdigit($contactToken)) throw new BadRequest('Personal reservation link is invalid.');
            $contact = $this->entityManager?->getRDBRepository('Contact')->where(['reservationToken' => $contactToken])->findOne();
            if (!$contact) throw new BadRequest('Personal reservation link is invalid.');
            $name = mb_substr(trim((string) $contact->get('firstName') . ' ' . (string) $contact->get('lastName')), 0, 150);
            $phone = mb_substr(trim((string) $contact->get('phoneNumber')), 0, 60);
        }
        $date = (string) ($data['date'] ?? '');
        $startAt = (string) ($data['startAt'] ?? '');
        if ($name === '' || $phone === '' || ($contactToken === '' && preg_match('/^09\d{9}$/', $phone) !== 1) || $startAt === '') throw new BadRequest('A valid name, mobile number, and time are required.');
        $duration = (int) $integration->get('durationMinutes');
        if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:00$/', $startAt) !== 1) throw new BadRequest('Selected reservation time is invalid.');
        try { $start = new \DateTimeImmutable($startAt, new \DateTimeZone('Asia/Tehran')); }
        catch (\Throwable) { throw new BadRequest('Selected reservation time is invalid.'); }
        if ($start->format('Y-m-d H:i:s') !== $startAt || $start->format('Y-m-d') !== $date) throw new BadRequest('Selected reservation time is invalid.');
        if ($date < (new \DateTimeImmutable('today', new \DateTimeZone('Asia/Tehran')))->format('Y-m-d')) throw new BadRequest('Reservations cannot be made in the past.');
        $end = $start->modify('+' . $duration . ' minutes');
        $rows = $this->entityManager?->getRDBRepository('BidarReservationCalendar')->where(['assignedUserId' => $integration->get('assignedUserId'), 'status' => 'Scheduled'])->find() ?? [];
        $reservations = [];
        foreach ($rows as $row) $reservations[] = ['startAt' => $row->get('startAt'), 'endAt' => $row->get('endAt'), 'bufferBeforeMinutes' => $row->get('bufferBeforeMinutes'), 'bufferAfterMinutes' => $row->get('bufferAfterMinutes')];
        try {
            $slots = ($this->service ?? new ReservationService())->availableSlots($date, (string) $integration->get('startTime'), (string) $integration->get('endTime'), $duration, (int) $integration->get('bufferBeforeMinutes'), (int) $integration->get('bufferAfterMinutes'), $reservations);
        } catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        if (!in_array($start->format('Y-m-d H:i'), $slots, true)) throw new BadRequest('The selected reservation time is no longer available.');
        if (!$this->entityManager) throw new BadRequest('Reservation service is unavailable.');
        $entity = $this->entityManager->getNewEntity('BidarReservationCalendar');
        EntityFieldSetter::set($entity, ['name' => 'رزرو آنلاین ' . $name, 'startAt' => $start->format('Y-m-d H:i:s'), 'endAt' => $end->format('Y-m-d H:i:s'), 'bufferBeforeMinutes' => (int) $integration->get('bufferBeforeMinutes'), 'bufferAfterMinutes' => (int) $integration->get('bufferAfterMinutes'), 'assignedUserId' => $integration->get('assignedUserId'), 'status' => 'Scheduled', 'contactName' => $name, 'contactPhone' => $phone, 'contactId' => $contact?->getId()]);
        $this->entityManager->saveEntity($entity);
        return ResponseComposer::json(['id' => $entity->getId(), 'message' => 'درخواست رزرو شما ثبت شد.'])->setStatus(201);
    }
}
