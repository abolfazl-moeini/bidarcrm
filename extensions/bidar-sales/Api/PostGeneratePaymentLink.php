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
use Espo\Modules\BidarSales\Services\ZarinpalGatewayClient;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

final class PostGeneratePaymentLink implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?ZarinpalGatewayClient $gateway = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('BidarPaymentInstallment', 'read')) throw new Forbidden('Payment link access is restricted.');
        $installment = $this->entityManager->getEntityById('BidarPaymentInstallment', (string) $request->getRouteParam('id'));
        if (!$installment) throw new NotFound('Installment not found.');
        if (!$this->acl->checkEntityRead($installment)) throw new Forbidden('Access denied to this installment.');
        if ($installment->get('status') !== 'Pending') throw new BadRequest('Only pending installments can be paid.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarPayment');
        if (!$integration || !$integration->get('gatewayEnabled')) throw new BadRequest('ZarinPal payments are not enabled.');
        $merchantId = trim((string) $integration->get('zarinpalMerchantId'));
        $callbackUrl = trim((string) $integration->get('callbackUrl'));
        $invoiceId = (string) ($installment->get('invoiceDocumentId') ?? '');
        $opportunityId = (string) ($installment->get('opportunityId') ?? '');
        $invoice = $invoiceId === '' ? null : $this->entityManager->getEntityById('BidarInvoiceDocument', $invoiceId);
        $opportunity = $opportunityId === '' ? null : $this->entityManager->getEntityById('Opportunity', $opportunityId);
        if (!$invoice || !$opportunity) throw new NotFound('Installment invoice or opportunity not found.');
        if (!$this->acl->checkEntityRead($invoice) || !$this->acl->checkEntityRead($opportunity)) throw new Forbidden('Access denied to the invoice or opportunity.');
        $amount = (int) round((float) $installment->get('amount'));
        if ($amount < 10_000) throw new BadRequest('Installment amount is below ZarinPal minimum.');
        try {
            $payment = ($this->gateway ?? new ZarinpalGatewayClient())->createPayment($merchantId, $amount, (string) $installment->get('name'), $callbackUrl);
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }
        $transaction = $this->entityManager->getNewEntity('BidarPaymentTransaction');
        if (!$this->acl->checkEntityCreate($transaction)) throw new Forbidden('Access denied to create a payment transaction.');
        EntityFieldSetter::set($transaction, [
            'name' => mb_substr((string) $installment->get('name'), 0, 150),
            'authority' => $payment['authority'], 'amount' => $amount,
            'status' => 'Pending', 'paymentUrl' => $payment['url'],
            'installmentId' => $installment->getId(), 'invoiceDocumentId' => $invoice->getId(), 'opportunityId' => $opportunity->getId(),
        ]);
        $this->entityManager->saveEntity($transaction);
        $installment->set('paymentUrl', $payment['url']);
        $this->entityManager->saveEntity($installment);
        return ResponseComposer::json(['url' => $payment['url'], 'transactionId' => $transaction->getId()])->setStatus(201);
    }
}
