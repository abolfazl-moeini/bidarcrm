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
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

final class PostReservationSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'edit')) throw new Forbidden('Reservation settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarReservation');
        if (!$integration) throw new NotFound('Reservation integration is not initialized.');
        if (!$this->acl->checkEntityEdit($integration)) throw new Forbidden('Access denied to reservation settings.');
        $data = (array) $request->getParsedBody();
        $enabled = $data['enabled'] ?? null;
        $duration = filter_var($data['durationMinutes'] ?? null, FILTER_VALIDATE_INT);
        $before = filter_var($data['bufferBeforeMinutes'] ?? null, FILTER_VALIDATE_INT);
        $after = filter_var($data['bufferAfterMinutes'] ?? null, FILTER_VALIDATE_INT);
        $start = (string) ($data['startTime'] ?? '');
        $end = (string) ($data['endTime'] ?? '');
        if (!is_bool($enabled) || $duration === false || $duration < 5 || $duration > 480 || $before === false || $before < 0 || $before > 480 || $after === false || $after < 0 || $after > 480 || preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $start) !== 1 || preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $end) !== 1 || $end <= $start) throw new BadRequest('Reservation availability settings are invalid.');
        $assignedUserId = trim((string) ($data['assignedUserId'] ?? $this->user->getId()));
        $assignee = $this->entityManager->getEntityById('User', $assignedUserId);
        if (!$assignee || !$assignee->get('isActive') || !$this->acl->checkEntityRead($assignee)) throw new BadRequest('Select an active reservation owner.');
        $token = trim((string) ($integration->get('publicToken') ?? ''));
        if ($enabled && $token === '') $token = bin2hex(random_bytes(32));
        EntityFieldSetter::set($integration, ['enabled' => $enabled, 'assignedUserId' => $assignedUserId, 'durationMinutes' => $duration, 'startTime' => $start, 'endTime' => $end, 'bufferBeforeMinutes' => $before, 'bufferAfterMinutes' => $after, 'publicToken' => $token]);
        $this->entityManager->saveEntity($integration);
        return ResponseComposer::json(['success' => true, 'enabled' => $enabled, 'publicUrl' => $enabled ? '/app/reserve/' . $token : '']);
    }
}
