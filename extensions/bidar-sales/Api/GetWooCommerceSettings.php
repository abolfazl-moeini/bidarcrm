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

final class GetWooCommerceSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'read')) throw new Forbidden('WooCommerce settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarWooCommerce');
        if (!$integration) throw new NotFound('WooCommerce integration is not initialized.');
        if (!$this->acl->checkEntityRead($integration)) throw new Forbidden('Access denied to WooCommerce settings.');
        $secret = (string) ($integration->get('webhookSecret') ?? '');
        return ResponseComposer::json([
            'enabled' => (bool) $integration->get('enabled'),
            'storeUrl' => (string) ($integration->get('storeUrl') ?? ''),
            'storeId' => (string) ($integration->get('storeId') ?? ''),
            'statusMapping' => $integration->get('statusMapping') ?? (object) [],
            'pipelineId' => $integration->get('pipelineId'),
            'assignedUserId' => $integration->get('assignedUserId'),
            'abandonedDelayMinutes' => (int) ($integration->get('abandonedDelayMinutes') ?? 15),
            'rialToTomanFactor' => (float) ($integration->get('rialToTomanFactor') ?? 0.1),
            'autoCreateProducts' => (bool) ($integration->get('autoCreateProducts') ?? true),
            'hasWebhookSecret' => $secret !== '',
            'webhookSecretMasked' => $secret === '' ? '' : str_repeat('•', 8),
        ]);
    }
}
