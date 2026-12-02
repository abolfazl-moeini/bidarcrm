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

final class PostWooCommerceSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'edit')) throw new Forbidden('WooCommerce settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarWooCommerce');
        if (!$integration) throw new NotFound('WooCommerce integration is not initialized.');
        if (!$this->acl->checkEntityEdit($integration)) throw new Forbidden('Access denied to WooCommerce settings.');
        $data = (array) $request->getParsedBody();
        if (!is_bool($data['enabled'] ?? null) || !is_bool($data['autoCreateProducts'] ?? null)) throw new BadRequest('Integration and product settings must be boolean.');
        $storeId = trim((string) ($data['storeId'] ?? ''));
        $url = trim((string) ($data['storeUrl'] ?? ''));
        if ($storeId === '' || strlen($storeId) > 80 || filter_var($url, FILTER_VALIDATE_URL) === false || !in_array(strtolower((string) parse_url($url, PHP_URL_SCHEME)), ['https'], true)) throw new BadRequest('A store identifier and HTTPS store URL are required.');
        $mapping = $data['statusMapping'] ?? null;
        if (is_object($mapping)) $mapping = get_object_vars($mapping);
        $pipelineId = trim((string) ($data['pipelineId'] ?? ''));
        if ($data['enabled'] && $pipelineId === '') throw new BadRequest('A pipeline is required when WooCommerce synchronization is enabled.');
        $pipeline = $pipelineId === '' ? null : $this->entityManager->getEntityById('Pipeline', $pipelineId);
        if ($pipelineId !== '' && (!$pipeline || !$this->acl->checkEntityRead($pipeline))) throw new BadRequest('The selected pipeline is unavailable.');
        $allowedStatuses = ['pending', 'processing', 'on-hold', 'completed', 'cancelled', 'refunded', 'failed', 'draft'];
        if (!is_array($mapping) || count($mapping) > count($allowedStatuses)) throw new BadRequest('WooCommerce status mapping is invalid.');
        foreach ($mapping as $status => $stageId) {
            if (!in_array((string) $status, $allowedStatuses, true) || !is_string($stageId) || trim($stageId) === '') throw new BadRequest('WooCommerce status mapping contains an invalid status or stage.');
            $stage = $this->entityManager->getEntityById('PipelineStage', $stageId);
            if (!$stage || !$this->acl->checkEntityRead($stage) || ($pipelineId !== '' && $stage->get('pipelineId') !== $pipelineId)) throw new BadRequest('A mapped stage must belong to the selected pipeline.');
        }
        $assignedUserId = trim((string) ($data['assignedUserId'] ?? ''));
        if ($assignedUserId !== '') {
            $assignedUser = $this->entityManager->getEntityById('User', $assignedUserId);
            if (!$assignedUser || !$assignedUser->get('isActive') || !$this->acl->checkEntityRead($assignedUser)) throw new BadRequest('The selected order owner is unavailable.');
        }
        $delay = filter_var($data['abandonedDelayMinutes'] ?? null, FILTER_VALIDATE_INT);
        $factor = $data['rialToTomanFactor'] ?? null;
        if ($delay === false || $delay < 0 || $delay > 1440 || !is_numeric($factor) || !is_finite((float) $factor) || (float) $factor <= 0 || (float) $factor > 1) throw new BadRequest('Abandoned-order delay or Rial conversion factor is invalid.');
        $secret = trim((string) ($data['webhookSecret'] ?? ''));
        if ($secret !== '' && strlen($secret) < 16) throw new BadRequest('Webhook secret must contain at least 16 characters.');
        EntityFieldSetter::set($integration, ['enabled' => $data['enabled'], 'storeUrl' => rtrim($url, '/'), 'storeId' => $storeId, 'statusMapping' => $mapping, 'pipelineId' => $pipelineId, 'assignedUserId' => $assignedUserId, 'abandonedDelayMinutes' => $delay, 'rialToTomanFactor' => (float) $factor, 'autoCreateProducts' => $data['autoCreateProducts']]);
        if ($secret !== '') $integration->set('webhookSecret', $secret);
        $this->entityManager->saveEntity($integration);
        return ResponseComposer::json(['success' => true, 'enabled' => $data['enabled'], 'storeId' => $storeId, 'hasWebhookSecret' => $secret !== '' || (string) $integration->get('webhookSecret') !== '', 'webhookSecretMasked' => str_repeat('•', 8)]);
    }
}
