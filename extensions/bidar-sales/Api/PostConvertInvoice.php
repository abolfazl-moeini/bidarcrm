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
use Espo\ORM\EntityManager;

final class PostConvertInvoice implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user) throw new Forbidden('Invoice access is required.');
        $invoice = $this->entityManager->getEntityById('BidarInvoiceDocument', (string) $request->getRouteParam('id'));
        if (!$invoice) throw new NotFound('Invoice not found.');
        if (!$this->acl->checkEntityEdit($invoice)) throw new Forbidden('Access denied to edit this invoice.');
        if ($invoice->get('documentType') !== 'Proforma' || $invoice->get('status') !== 'Issued') throw new BadRequest('Only an issued proforma can be converted once.');
        $invoice->set('documentType', 'Invoice');
        $this->entityManager->saveEntity($invoice);
        return ResponseComposer::json(['id' => $invoice->getId(), 'name' => $invoice->get('name'), 'total' => $invoice->get('total'), 'documentType' => 'Invoice']);
    }
}
