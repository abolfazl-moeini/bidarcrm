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
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

final class PostReservation implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?ReservationService $service = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarReservationCalendar', 'create')) throw new Forbidden('Reservation access denied.');
        $data = (array) $request->getParsedBody();
        $name = trim((string) ($data['name'] ?? ''));
        $startAt = trim((string) ($data['startAt'] ?? ''));
        $endAt = trim((string) ($data['endAt'] ?? ''));
        $assignedUserId = trim((string) ($data['assignedUserId'] ?? $this->user->getId()));
        $bufferBefore = filter_var($data['bufferBeforeMinutes'] ?? 0, FILTER_VALIDATE_INT);
        $bufferAfter = filter_var($data['bufferAfterMinutes'] ?? 0, FILTER_VALIDATE_INT);
        if ($bufferBefore === false || $bufferAfter === false || $bufferBefore < 0 || $bufferAfter < 0 || $bufferBefore > 480 || $bufferAfter > 480) throw new BadRequest('Reservation buffers must be between zero and 480 minutes.');
        if ($name === '' || mb_strlen($name) > 255 || $assignedUserId === '') throw new BadRequest('Reservation title and assignee are required.');
        if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $startAt) !== 1 || preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $endAt) !== 1) {
            throw new BadRequest('Reservation start and end must use YYYY-MM-DD HH:MM:SS.');
        }
        $assignee = $this->entityManager->getEntityById('User', $assignedUserId);
        if ($assignee === null || !$assignee->get('isActive') || !$this->acl->checkEntityRead($assignee)) throw new Forbidden('Reservation assignee is unavailable.');

        return $this->entityManager->getTransactionManager()->run(function () use ($data, $name, $startAt, $endAt, $assignedUserId, $bufferBefore, $bufferAfter): Response {
            $existingRows = $this->entityManager->getRDBRepository('BidarReservationCalendar')->where(['assignedUserId' => $assignedUserId, 'status' => 'Scheduled'])->find();
            $existing = [];
            foreach ($existingRows as $row) {
                if ($this->acl->checkEntityRead($row)) $existing[] = ['startAt' => $row->get('startAt'), 'endAt' => $row->get('endAt'), 'bufferBeforeMinutes' => $row->get('bufferBeforeMinutes'), 'bufferAfterMinutes' => $row->get('bufferAfterMinutes')];
            }
            try { ($this->service ?? new ReservationService())->assertAvailable($startAt, $endAt, $existing, $bufferBefore, $bufferAfter); }
            catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
            $entity = $this->entityManager->getNewEntity('BidarReservationCalendar');
            if (!$this->acl->checkEntityCreate($entity)) throw new Forbidden('Reservation creation denied.');
            EntityFieldSetter::set($entity, ['name' => $name, 'startAt' => $startAt, 'endAt' => $endAt, 'bufferBeforeMinutes' => $bufferBefore, 'bufferAfterMinutes' => $bufferAfter, 'assignedUserId' => $assignedUserId, 'status' => 'Scheduled', 'contactName' => mb_substr(trim((string) ($data['contactName'] ?? '')), 0, 150), 'contactPhone' => mb_substr(trim((string) ($data['contactPhone'] ?? '')), 0, 60), 'description' => trim((string) ($data['description'] ?? ''))]);
            $this->entityManager->saveEntity($entity);
            return ResponseComposer::json(['id' => $entity->getId(), 'name' => $name, 'startAt' => $startAt, 'endAt' => $endAt, 'assignedUserId' => $assignedUserId, 'status' => 'Scheduled'])->setStatus(201);
        });
    }
}
