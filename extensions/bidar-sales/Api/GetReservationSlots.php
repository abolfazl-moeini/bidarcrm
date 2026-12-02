<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\ReservationService;
use Espo\ORM\EntityManager;

final class GetReservationSlots implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?ReservationService $service = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('BidarReservationCalendar', 'read')) throw new Forbidden('Reservation calendar access denied.');
        $assignedUserId = trim((string) $request->getQueryParam('assignedUserId'));
        $date = (string) $request->getQueryParam('date');
        $start = (string) $request->getQueryParam('startTime');
        $end = (string) $request->getQueryParam('endTime');
        $duration = filter_var($request->getQueryParam('durationMinutes'), FILTER_VALIDATE_INT);
        $before = filter_var($request->getQueryParam('bufferBeforeMinutes') ?? 0, FILTER_VALIDATE_INT);
        $after = filter_var($request->getQueryParam('bufferAfterMinutes') ?? 0, FILTER_VALIDATE_INT);
        if ($assignedUserId === '' || $duration === false || $before === false || $after === false) throw new BadRequest('Reservation availability parameters are invalid.');
        $assignee = $this->entityManager->getEntityById('User', $assignedUserId);
        if (!$assignee || !$this->acl->checkEntityRead($assignee)) throw new Forbidden('Reservation calendar is unavailable.');

        $rows = $this->entityManager->getRDBRepository('BidarReservationCalendar')->where(['assignedUserId' => $assignedUserId, 'status' => 'Scheduled'])->find();
        $reservations = [];
        foreach ($rows as $row) {
            if ($this->acl->checkEntityRead($row)) $reservations[] = [
                'startAt' => $row->get('startAt'), 'endAt' => $row->get('endAt'),
                'bufferBeforeMinutes' => $row->get('bufferBeforeMinutes'), 'bufferAfterMinutes' => $row->get('bufferAfterMinutes'),
            ];
        }
        try {
            $slots = ($this->service ?? new ReservationService())->availableSlots($date, $start, $end, $duration, $before, $after, $reservations);
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }
        return ResponseComposer::json(['list' => $slots]);
    }
}
