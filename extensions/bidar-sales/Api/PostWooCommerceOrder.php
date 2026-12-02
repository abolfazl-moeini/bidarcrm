<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;
use Espo\ORM\EntityManager;
use Espo\Modules\BidarSales\Services\WooCommerceOrderService;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;

final class PostWooCommerceOrder implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?WooCommerceOrderService $service = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager) throw new Forbidden('WooCommerce webhook is unavailable.');
        $storeId = trim((string) $request->getRouteParam('storeId'));
        $integration = $this->entityManager->getEntityById('Integration', 'BidarWooCommerce');
        if (!$integration || !$integration->get('enabled') || $integration->get('storeId') !== $storeId) throw new NotFound('WooCommerce store is not configured.');
        $secret = (string) ($integration->get('webhookSecret') ?? '');
        $rawBody = $request->getBodyContents() ?? '';
        $signature = $request->getHeader('X-WC-Webhook-Signature') ?? '';
        if ($secret === '' || $signature === '' || !hash_equals(base64_encode(hash_hmac('sha256', $rawBody, $secret, true)), $signature)) throw new Forbidden('Invalid WooCommerce webhook signature.');
        $payload = $this->toArray($request->getParsedBody());
        $mapping = $this->toArray($integration->get('statusMapping'));
        $factor = (float) ($integration->get('rialToTomanFactor') ?? 0.1);
        try { $order = ($this->service ?? new WooCommerceOrderService())->normalizeOrder($payload, $storeId, $mapping, $factor); }
        catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        $delay = (int) ($integration->get('abandonedDelayMinutes') ?? 15);
        if (($payload['status'] ?? '') === 'pending' && !empty($payload['date_created'])) {
            try {
                if (($this->service ?? new WooCommerceOrderService())->isAbandonedOrderDelayed('pending', (string) $payload['date_created'], $delay)) return ResponseComposer::json(['success' => true, 'delayed' => true, 'externalOrderId' => $order['externalOrderId']])->setStatus(202);
            } catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        }
        $existing = $this->entityManager->getRDBRepository('Opportunity')->where(['externalOrderId' => $order['externalOrderId']])->findOne();
        $pipelineId = trim((string) ($integration->get('pipelineId') ?? ''));
        $stage = $this->entityManager->getEntityById('PipelineStage', $order['pipelineStageId']);
        if (!$stage || $pipelineId === '' || $stage->get('pipelineId') !== $pipelineId) throw new BadRequest('Mapped pipeline stage does not belong to the configured pipeline.');
        return $this->entityManager->getTransactionManager()->run(function () use ($existing, $order, $pipelineId, $stage, $integration): Response {
            $opportunity = $existing ?? $this->entityManager->getNewEntity('Opportunity');
            EntityFieldSetter::set($opportunity, [
                'name' => $order['name'], 'amount' => $order['amount'], 'currencyCode' => $order['currencyCode'],
                'externalOrderId' => $order['externalOrderId'], 'pipelineId' => $pipelineId,
                'pipelineStageId' => $stage->getId(), 'stage' => $stage->get('name'),
                'assignedUserId' => $integration->get('assignedUserId') ?: null,
            ]);
            $this->entityManager->saveEntity($opportunity);

            $contact = $this->resolveContact($order['contact']);
            if ($contact) {
                $opportunity->set('contactId', $contact->getId());
                $this->entityManager->saveEntity($opportunity);
            }
            $currentLineIds = [];
            foreach ($order['items'] as $item) {
                $currentLineIds[] = $item['externalLineItemId'];
                $lineEntity = $this->entityManager->getRDBRepository('BidarDealItem')->where(['externalLineItemId' => $item['externalLineItemId']])->findOne();
                $product = $item['sku'] === '' ? null : $this->entityManager->getRDBRepository('BidarProduct')->where(['sku' => $item['sku']])->findOne();
                if (!$product && $item['sku'] !== '' && $integration->get('autoCreateProducts')) {
                    $product = $this->entityManager->getNewEntity('BidarProduct');
                    EntityFieldSetter::set($product, ['name' => $item['name'], 'sku' => $item['sku'], 'unitPrice' => $item['unitPrice'], 'currencyCode' => 'IRT', 'isActive' => true]);
                    $this->entityManager->saveEntity($product);
                }
                $lineEntity ??= $this->entityManager->getNewEntity('BidarDealItem');
                EntityFieldSetter::set($lineEntity, ['name' => $item['name'], 'quantity' => $item['quantity'], 'unitPrice' => $item['unitPrice'], 'currencyCode' => 'IRT', 'lineTotal' => $item['unitPrice'] * $item['quantity'], 'externalLineItemId' => $item['externalLineItemId'], 'opportunityId' => $opportunity->getId(), 'productId' => $product?->getId()]);
                $this->entityManager->saveEntity($lineEntity);
            }
            $orderPrefix = (string) $order['externalOrderId'] . ':';
            foreach ($this->entityManager->getRDBRepository('BidarDealItem')->where(['opportunityId' => $opportunity->getId()])->find() as $oldLine) {
                $externalLineId = (string) ($oldLine->get('externalLineItemId') ?? '');
                if (str_starts_with($externalLineId, $orderPrefix) && !in_array($externalLineId, $currentLineIds, true)) {
                    $this->entityManager->removeEntity($oldLine);
                }
            }
            return ResponseComposer::json(['success' => true, 'created' => $existing === null, 'id' => $opportunity->getId(), 'externalOrderId' => $order['externalOrderId']])->setStatus($existing === null ? 201 : 200);
        });
    }

    private function resolveContact(array $data): ?\Espo\ORM\Entity
    {
        $email = strtolower(trim((string) ($data['emailAddress'] ?? '')));
        if ($email !== '') {
            $contact = $this->entityManager->getRDBRepository('Contact')->where(['emailAddress' => $email])->findOne();
            if ($contact) return $contact;
        }
        if (trim((string) ($data['lastName'] ?? '')) === '' && trim((string) ($data['firstName'] ?? '')) === '') return null;
        $contact = $this->entityManager->getNewEntity('Contact');
        EntityFieldSetter::set($contact, $data);
        $this->entityManager->saveEntity($contact);
        return $contact;
    }

    /** @return array<string, mixed> */
    private function toArray(mixed $value): array
    {
        if (is_object($value)) return get_object_vars($value);
        return is_array($value) ? $value : [];
    }
}
