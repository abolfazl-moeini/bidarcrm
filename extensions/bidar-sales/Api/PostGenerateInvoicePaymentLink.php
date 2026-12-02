<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use DateTimeImmutable;
use DateTimeZone;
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
use Espo\Modules\BidarSales\Services\ZarinpalGatewayClient;
use Espo\ORM\EntityManager;

final class PostGenerateInvoicePaymentLink implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?ZarinpalGatewayClient $gateway = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('BidarInvoiceDocument', 'read')) throw new Forbidden('Invoice payment access is restricted.');
        $invoice = $this->entityManager->getEntityById('BidarInvoiceDocument', (string) $request->getRouteParam('id'));
        if (!$invoice) throw new NotFound('Invoice not found.');
        if (!$this->acl->checkEntityRead($invoice)) throw new Forbidden('Access denied to this invoice.');
        if (in_array($invoice->get('status'), ['Paid', 'Cancelled'], true)) throw new BadRequest('This invoice cannot accept a payment.');
        $amount = (int) round((float) $invoice->get('total'));
        if ($amount < 10_000) throw new BadRequest('Invoice amount is below ZarinPal minimum.');
        $existing = $this->entityManager->getRDBRepository('BidarPaymentInstallment')->where(['invoiceDocumentId' => $invoice->getId()])->find();
        if (count($existing) > 0) throw new BadRequest('An installment plan already exists for this invoice.');
        $opportunity = $this->entityManager->getEntityById('Opportunity', (string) $invoice->get('opportunityId'));
        if (!$opportunity) throw new NotFound('Invoice opportunity not found.');
        if (!$this->acl->checkEntityRead($opportunity)) throw new Forbidden('Access denied to this opportunity.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarPayment');
        if (!$integration || !$integration->get('gatewayEnabled')) throw new BadRequest('ZarinPal payments are not enabled.');
        $installment = $this->entityManager->getNewEntity('BidarPaymentInstallment');
        $transaction = $this->entityManager->getNewEntity('BidarPaymentTransaction');
        if (!$this->acl->checkEntityCreate($installment) || !$this->acl->checkEntityCreate($transaction)) throw new Forbidden('Access denied to create a payment record.');
        $callback = trim((string) $integration->get('callbackUrl'));
        try {
            $payment = ($this->gateway ?? new ZarinpalGatewayClient())->createPayment(trim((string) $integration->get('zarinpalMerchantId')), $amount, (string) $invoice->get('name'), $callback);
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }

        EntityFieldSetter::set($installment, ['name' => mb_substr((string) $invoice->get('name') . ' - پرداخت کامل', 0, 150), 'amount' => $amount, 'dueDate' => (new DateTimeImmutable('now', new DateTimeZone('Asia/Tehran')))->format('Y-m-d'), 'status' => 'Pending', 'invoiceDocumentId' => $invoice->getId(), 'opportunityId' => $opportunity->getId(), 'assignedUserId' => $this->user->getId(), 'paymentUrl' => $payment['url']]);
        $transactionId = '';
        $this->entityManager->getTransactionManager()->run(function () use ($installment, $transaction, $payment, $amount, $invoice, $opportunity, &$transactionId): void {
            $this->entityManager->saveEntity($installment);
            EntityFieldSetter::set($transaction, ['name' => mb_substr((string) $installment->get('name'), 0, 150), 'authority' => $payment['authority'], 'amount' => $amount, 'status' => 'Pending', 'paymentUrl' => $payment['url'], 'installmentId' => $installment->getId(), 'invoiceDocumentId' => $invoice->getId(), 'opportunityId' => $opportunity->getId()]);
            $this->entityManager->saveEntity($transaction);
            $transactionId = (string) $transaction->getId();
        });
        return ResponseComposer::json(['url' => $payment['url'], 'transactionId' => $transactionId])->setStatus(201);
    }
}
