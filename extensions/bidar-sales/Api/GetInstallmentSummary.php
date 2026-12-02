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
use Espo\Modules\BidarSales\Services\InstallmentSummaryService;
use Espo\ORM\EntityManager;

final class GetInstallmentSummary implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user) throw new Forbidden('Authenticated installment access is required.');
        $invoice = $this->entityManager->getEntityById('BidarInvoiceDocument', (string) $request->getRouteParam('id'));
        if (!$invoice) throw new NotFound('Invoice not found.');
        if (!$this->acl->checkEntityRead($invoice)) throw new Forbidden('Access denied to this invoice.');
        $rows = [];
        foreach ($this->entityManager->getRDBRepository('BidarPaymentInstallment')->where(['invoiceDocumentId' => $invoice->getId()])->find() as $installment) {
            if (!$this->acl->checkEntityRead($installment)) throw new Forbidden('Access denied to one or more installments.');
            $rows[] = ['id' => $installment->getId(), 'amount' => $installment->get('amount'), 'status' => $installment->get('status')];
        }
        return ResponseComposer::json((new InstallmentSummaryService())->summarize($rows));
    }
}
