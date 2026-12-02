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
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

final class PostCloneInvoice implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user) throw new Forbidden('Invoice access is required.');
        $source = $this->entityManager->getEntityById('BidarInvoiceDocument', (string) $request->getRouteParam('id'));
        if (!$source) throw new NotFound('Invoice not found.');
        if (!$this->acl->checkEntityRead($source)) throw new Forbidden('Access denied to this invoice.');
        $copy = $this->entityManager->getNewEntity('BidarInvoiceDocument');
        if (!$this->acl->checkEntityCreate($copy)) throw new Forbidden('Access denied to create an invoice.');
        EntityFieldSetter::set($copy, [
            'name' => mb_substr((string) $source->get('name') . ' - کپی', 0, 150),
            'documentType' => 'Proforma', 'status' => 'Issued',
            'opportunityId' => $source->get('opportunityId'),
            'subtotal' => $source->get('subtotal'), 'globalDiscount' => $source->get('globalDiscount'),
            'customerDiscount' => $source->get('customerDiscount'), 'customerDiscountPercent' => $source->get('customerDiscountPercent'),
            'taxPercent' => $source->get('taxPercent'), 'taxableAmount' => $source->get('taxableAmount'),
            'taxAmount' => $source->get('taxAmount'), 'total' => $source->get('total'),
        ]);
        $printSettings = $this->entityManager->getEntityById('Integration', 'BidarInvoicePrint');
        if ($printSettings !== null) {
            // Number allocation is a server-side, transactional concern. Any user
            // allowed to create an invoice may consume a number, matching the
            // create endpoint; only the settings write endpoint is admin-only.
            $allocation = (new \Espo\Modules\BidarSales\Services\InvoiceNumberAllocator())->allocate(
                max(1, (int) ($printSettings->get('nextNumber') ?? 1)),
                (string) ($printSettings->get('numberPrefix') ?? ''),
                0,
                is_array($printSettings->get('releasedNumbers')) ? $printSettings->get('releasedNumbers') : []
            );
            EntityFieldSetter::set($copy, ['number' => $allocation['number'], 'numberLabel' => $allocation['numberLabel']]);
            EntityFieldSetter::set($printSettings, ['nextNumber' => $allocation['nextNumber'], 'releasedNumbers' => $allocation['releasedNumbers']]);
            $this->entityManager->getTransactionManager()->run(function () use ($copy, $printSettings): void {
                $this->entityManager->saveEntity($copy);
                $this->entityManager->saveEntity($printSettings);
            });
        } else {
            $this->entityManager->saveEntity($copy);
        }
        return ResponseComposer::json(['id' => $copy->getId(), 'name' => $copy->get('name'), 'total' => $copy->get('total'), 'documentType' => 'Proforma', 'number' => $copy->get('number'), 'numberLabel' => $copy->get('numberLabel')])->setStatus(201);
    }
}
