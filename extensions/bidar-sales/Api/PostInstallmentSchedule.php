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
use Espo\Modules\BidarSales\Services\InstallmentScheduleBuilder;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

final class PostInstallmentSchedule implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Acl $acl = null,
        private ?User $user = null,
        private ?InstallmentScheduleBuilder $builder = null
    ) {}

    public function process(Request $request): Response
    {
        if ($this->entityManager === null || $this->acl === null || $this->user === null) {
            throw new Forbidden('Authenticated installment access is required.');
        }
        $data = (array) $request->getParsedBody();
        $invoiceId = trim((string) ($data['invoiceDocumentId'] ?? ''));
        if ($invoiceId === '') throw new BadRequest('Invoice ID is required.');
        $invoice = $this->entityManager->getEntityById('BidarInvoiceDocument', $invoiceId);
        if ($invoice === null) throw new NotFound('Invoice not found.');
        if (!$this->acl->checkEntityRead($invoice)) throw new Forbidden('Access denied to this invoice.');

        $opportunityId = (string) ($invoice->get('opportunityId') ?? '');
        $opportunity = $opportunityId === '' ? null : $this->entityManager->getEntityById('Opportunity', $opportunityId);
        if ($opportunity === null) throw new NotFound('Invoice opportunity not found.');
        if (!$this->acl->checkEntityRead($opportunity)) throw new Forbidden('Access denied to this opportunity.');

        $interval = $this->boundedInteger($data['intervalDays'] ?? null, 'Interval', 1, 365);
        $count = $this->boundedInteger($data['installmentCount'] ?? null, 'Installment count', 1, 120);
        $date = (string) ($data['startDate'] ?? '');
        $firstDueDate = DateTimeImmutable::createFromFormat('!Y-m-d', $date, new DateTimeZone('Asia/Tehran'));
        if ($firstDueDate === false || $firstDueDate->format('Y-m-d') !== $date) throw new BadRequest('Start date must use YYYY-MM-DD.');

        $existing = $this->entityManager->getRDBRepository('BidarPaymentInstallment')
            ->where(['invoiceDocumentId' => $invoiceId, 'status' => 'Pending'])
            ->find();
        if (count($existing) > 0) throw new BadRequest('An unpaid schedule already exists for this invoice.');

        $schedule = ($this->builder ?? new InstallmentScheduleBuilder())->build(
            (int) round((float) ($invoice->get('total') ?? 0)),
            $count,
            $interval,
            $firstDueDate
        );
        $created = [];
        $this->entityManager->getTransactionManager()->run(function () use ($schedule, $invoice, $opportunity, &$created): void {
            foreach ($schedule as $entry) {
                $installment = $this->entityManager->getNewEntity('BidarPaymentInstallment');
                if (!$this->acl->checkEntityCreate($installment)) throw new Forbidden('Access denied to create installments.');
                EntityFieldSetter::set($installment, [
                    'name' => mb_substr((string) $invoice->get('name') . ' - ' . $entry['number'], 0, 150),
                    'amount' => $entry['amount'],
                    'dueDate' => $entry['dueDate'],
                    'status' => 'Pending',
                    'invoiceDocumentId' => $invoice->getId(),
                    'opportunityId' => $opportunity->getId(),
                    'assignedUserId' => $this->user->getId(),
                ]);
                $this->entityManager->saveEntity($installment);
                $created[] = ['id' => $installment->getId(), ...$entry];
            }
        });
        return ResponseComposer::json(['list' => $created, 'total' => array_sum(array_column($created, 'amount'))])->setStatus(201);
    }

    private function boundedInteger(mixed $value, string $name, int $min, int $max): int
    {
        if (!is_numeric($value) || (float) $value !== (float) (int) $value || (int) $value < $min || (int) $value > $max) {
            throw new BadRequest("{$name} is out of range.");
        }
        return (int) $value;
    }
}
