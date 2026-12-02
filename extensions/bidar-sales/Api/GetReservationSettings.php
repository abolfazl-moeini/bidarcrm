<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

final class GetReservationSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'read')) throw new Forbidden('Reservation settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarReservation');
        if (!$integration) throw new NotFound('Reservation integration is not initialized.');
        if (!$this->acl->checkEntityRead($integration)) throw new Forbidden('Access denied to reservation settings.');
        return ResponseComposer::json([
            'enabled' => (bool) $integration->get('enabled'),
            'assignedUserId' => $integration->get('assignedUserId'),
            'durationMinutes' => (int) ($integration->get('durationMinutes') ?? 60),
            'startTime' => (string) ($integration->get('startTime') ?? '09:00'),
            'endTime' => (string) ($integration->get('endTime') ?? '17:00'),
            'bufferBeforeMinutes' => (int) ($integration->get('bufferBeforeMinutes') ?? 0),
            'bufferAfterMinutes' => (int) ($integration->get('bufferAfterMinutes') ?? 0),
            'publicUrl' => (string) $integration->get('publicToken') === '' ? '' : '/app/reserve/' . $integration->get('publicToken'),
        ]);
    }
}
