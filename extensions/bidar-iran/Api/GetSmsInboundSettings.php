<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

final class GetSmsInboundSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('Integration', 'read')) throw new Forbidden('SMS inbound settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarSms');
        if (!$integration) throw new NotFound('SMS integration has not been initialized.');
        if (!$this->acl->checkEntityRead($integration)) throw new Forbidden('Access denied to SMS settings.');
        $secret = (string) ($integration->get('hmacSecret') ?? '');
        return ResponseComposer::json([
            'enabled' => (bool) $integration->get('enabled'),
            'hasHmacSecret' => $secret !== '',
            'hmacSecretMasked' => $secret === '' ? '' : str_repeat('•', 8),
            'bulkApprovalEnabled' => (bool) $integration->get('bulkApprovalEnabled'),
            'bulkApprovalThreshold' => (int) ($integration->get('bulkApprovalThreshold') ?? 10),
        ]);
    }
}
