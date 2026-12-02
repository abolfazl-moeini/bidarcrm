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
use Espo\Modules\BidarSales\Services\InvoiceNumberAllocator;
use Espo\ORM\EntityManager;

final class DeleteInvoiceDocument implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user) throw new Forbidden('Authenticated invoice access is required.');
        $document = $this->entityManager->getEntityById('BidarInvoiceDocument', (string) $request->getRouteParam('id'));
        if (!$document) throw new NotFound('Invoice document not found.');
        if (!$this->acl->checkEntityDelete($document)) throw new Forbidden('Access denied to delete this invoice document.');
        if ($document->get('status') === 'Paid') throw new Forbidden('Paid invoice documents cannot be deleted.');
        $transaction = $this->entityManager->getRDBRepository('BidarPaymentTransaction')
            ->where(['invoiceDocumentId' => $document->getId()])
            ->findOne();
        if ($transaction) throw new Forbidden('Invoice documents with payment history cannot be deleted.');

        $number = (int) ($document->get('number') ?? 0);
        $settings = $number > 0 ? $this->entityManager->getEntityById('Integration', 'BidarInvoicePrint') : null;
        if ($number > 0) {
            if (!$settings || !$this->acl->checkScope('Integration', 'edit') || !$this->acl->checkEntityEdit($settings)) throw new Forbidden('Access denied to release the invoice number.');
            $released = is_array($settings->get('releasedNumbers')) ? $settings->get('releasedNumbers') : [];
            $allocation = (new InvoiceNumberAllocator())->release($number, max(1, (int) ($settings->get('nextNumber') ?? 1)), $released);
            EntityFieldSetter::set($settings, $allocation);
        }

        $this->entityManager->getTransactionManager()->run(function () use ($document, $settings): void {
            $this->entityManager->removeEntity($document);
            if ($settings) $this->entityManager->saveEntity($settings);
        });
        return ResponseComposer::json(['success' => true, 'releasedNumber' => $number ?: null]);
    }
}
