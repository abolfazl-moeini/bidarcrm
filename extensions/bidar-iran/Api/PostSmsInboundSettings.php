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
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

final class PostSmsInboundSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('Integration', 'edit')) throw new Forbidden('SMS inbound settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarSms');
        if (!$integration) throw new NotFound('SMS integration has not been initialized.');
        if (!$this->acl->checkEntityEdit($integration)) throw new Forbidden('Access denied to edit SMS settings.');
        $data = $request->getParsedBody();
        if ($data instanceof \stdClass) $data = get_object_vars($data);
        if (!is_array($data) || !is_bool($data['enabled'] ?? null)) throw new BadRequest('Enabled must be boolean.');
        $newSecret = trim((string) ($data['hmacSecret'] ?? ''));
        if ($newSecret !== '' && (strlen($newSecret) < 16 || strlen($newSecret) > 512)) throw new BadRequest('Webhook HMAC secret must contain 16 to 512 characters.');
        $storedSecret = (string) ($integration->get('hmacSecret') ?? '');
        if ($data['enabled'] && $storedSecret === '' && $newSecret === '') throw new BadRequest('Configure a webhook HMAC secret before enabling inbound SMS.');
        $bulkEnabled = $data['bulkApprovalEnabled'] ?? (bool) $integration->get('bulkApprovalEnabled');
        $threshold = $data['bulkApprovalThreshold'] ?? (int) ($integration->get('bulkApprovalThreshold') ?? 10);
        if (!is_bool($bulkEnabled)) throw new BadRequest('Bulk approval setting must be boolean.');
        if (!is_int($threshold) || $threshold < 1 || $threshold > 10000) throw new BadRequest('Bulk approval threshold must be an integer from 1 to 10000.');
        $integration->set('enabled', $data['enabled']);
        $integration->set('bulkApprovalEnabled', $bulkEnabled);
        $integration->set('bulkApprovalThreshold', $threshold);
        if ($newSecret !== '') $integration->set('hmacSecret', $newSecret);
        $this->entityManager->saveEntity($integration);
        $secret = (string) ($integration->get('hmacSecret') ?? '');
        return ResponseComposer::json(['success' => true, 'enabled' => $data['enabled'], 'hasHmacSecret' => $secret !== '', 'hmacSecretMasked' => $secret === '' ? '' : str_repeat('•', 8), 'bulkApprovalEnabled' => $bulkEnabled, 'bulkApprovalThreshold' => $threshold]);
    }
}
