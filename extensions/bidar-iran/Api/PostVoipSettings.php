<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

final class PostVoipSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'edit')) throw new Forbidden('VoIP settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarVoip');
        if (!$integration) {
            $integration = $this->entityManager->getNewEntity('Integration');
            $integration->set('id', 'BidarVoip');
            if (!$this->acl->checkEntityCreate($integration)) throw new Forbidden('Access denied to VoIP settings.');
        } elseif (!$this->acl->checkEntityEdit($integration)) {
            throw new Forbidden('Access denied to edit VoIP settings.');
        }
        $data = (array) $request->getParsedBody();
        if (!is_bool($data['enabled'] ?? null)) throw new BadRequest('Enabled must be boolean.');
        $ips = trim((string) ($data['allowedIps'] ?? ''));
        foreach (preg_split('/[,\s]+/', $ips, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $ip) if (filter_var($ip, FILTER_VALIDATE_IP) === false) throw new BadRequest('Every allowed IP must be a valid IP address.');
        $integration->set('enabled', $data['enabled']);
        $integration->set('allowedIps', $ips);
        if (array_key_exists('webhookSecret', $data) && trim((string) $data['webhookSecret']) !== '') {
            if (strlen((string) $data['webhookSecret']) < 16) throw new BadRequest('Webhook secret must contain at least 16 characters.');
            $integration->set('webhookSecret', (string) $data['webhookSecret']);
        }
        $this->entityManager->saveEntity($integration);
        $secret = (string) ($integration->get('webhookSecret') ?? '');
        return ResponseComposer::json(['success' => true, 'enabled' => $data['enabled'], 'allowedIps' => $ips, 'hasWebhookSecret' => $secret !== '', 'webhookSecretMasked' => $secret === '' ? '' : str_repeat('•', 8)]);
    }
}
