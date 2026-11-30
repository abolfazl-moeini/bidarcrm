<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

final class GetVoipSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'read')) throw new Forbidden('VoIP settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarVoip');
        if (!$integration) {
            return ResponseComposer::json(['enabled' => false, 'allowedIps' => '', 'hasWebhookSecret' => false, 'webhookSecretMasked' => '']);
        }
        if (!$this->acl->checkEntityRead($integration)) throw new Forbidden('Access denied to VoIP settings.');
        $secret = (string) ($integration->get('webhookSecret') ?? '');
        return ResponseComposer::json([
            'enabled' => (bool) $integration->get('enabled'),
            'allowedIps' => (string) ($integration->get('allowedIps') ?? ''),
            'hasWebhookSecret' => $secret !== '',
            'webhookSecretMasked' => $secret === '' ? '' : str_repeat('•', 8),
        ]);
    }
}
