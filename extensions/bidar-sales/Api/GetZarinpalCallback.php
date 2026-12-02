<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\NotFound;
use Espo\Modules\BidarSales\Services\ZarinpalGatewayClient;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

final class GetZarinpalCallback implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?ZarinpalGatewayClient $gateway = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager) throw new BadRequest('Payment callback is unavailable.');
        $authority = trim((string) $request->getQueryParam('Authority'));
        $status = strtoupper(trim((string) $request->getQueryParam('Status')));
        if ($authority === '' || strlen($authority) > 64) throw new BadRequest('Payment authority is invalid.');
        $transaction = $this->entityManager->getRDBRepository('BidarPaymentTransaction')->where(['authority' => $authority])->findOne();
        if (!$transaction) throw new NotFound('Payment transaction not found.');
        if ($transaction->get('status') === 'Paid') return ResponseComposer::json(['success' => true, 'alreadyVerified' => true, 'referenceId' => $transaction->get('referenceId')]);
        if ($status !== 'OK') {
            $transaction->set('status', 'Failed');
            $this->entityManager->saveEntity($transaction);
            return ResponseComposer::json(['success' => false, 'status' => 'Failed']);
        }
        $integration = $this->entityManager->getEntityById('Integration', 'BidarPayment');
        if (!$integration || !$integration->get('gatewayEnabled')) throw new BadRequest('ZarinPal payments are not enabled.');
        $amount = (int) round((float) $transaction->get('amount'));
        try {
            $verification = ($this->gateway ?? new ZarinpalGatewayClient())->verifyPayment((string) $integration->get('zarinpalMerchantId'), $amount, $authority);
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }
        $installment = $this->entityManager->getEntityById('BidarPaymentInstallment', (string) $transaction->get('installmentId'));
        $invoice = $this->entityManager->getEntityById('BidarInvoiceDocument', (string) $transaction->get('invoiceDocumentId'));
        if (!$installment || !$invoice) throw new NotFound('Payment installment or invoice not found.');
        if ($installment->get('status') !== 'Paid') {
            $this->entityManager->getTransactionManager()->run(function () use ($transaction, $installment, $invoice, $verification): void {
                $now = (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->format('Y-m-d H:i:s');
                EntityFieldSetter::set($transaction, ['status' => 'Paid', 'referenceId' => $verification['referenceId']]);
                EntityFieldSetter::set($installment, ['status' => 'Paid', 'paidAt' => $now]);
                $this->entityManager->saveEntity($transaction);
                $this->entityManager->saveEntity($installment);
                $installments = $this->entityManager->getRDBRepository('BidarPaymentInstallment')
                    ->where(['invoiceDocumentId' => $invoice->getId()])->find();
                $allSettled = true;
                foreach ($installments as $item) {
                    if (!in_array($item->get('status'), ['Paid', 'Cancelled'], true)) { $allSettled = false; break; }
                }
                if ($allSettled) {
                    $invoice->set('status', 'Paid');
                    $this->entityManager->saveEntity($invoice);
                }
                $note = $this->entityManager->getNewEntity('Note');
                EntityFieldSetter::set($note, ['type' => 'Post', 'post' => 'پرداخت قسط «' . (string) $installment->get('name') . '» تأیید شد. کد پیگیری: ' . $verification['referenceId'], 'parentType' => 'Opportunity', 'parentId' => (string) $transaction->get('opportunityId')]);
                $this->entityManager->saveEntity($note);
            });
        }
        return ResponseComposer::json(['success' => true, 'referenceId' => $verification['referenceId']]);
    }
}
