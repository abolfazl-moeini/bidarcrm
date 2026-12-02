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
use Espo\Modules\BidarSales\Services\InvoiceCalculator;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\Modules\BidarSales\Services\InvoiceNumberAllocator;
use Espo\ORM\EntityManager;

final class PostInvoiceDocument implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Acl $acl = null,
        private ?User $user = null,
        private ?InvoiceCalculator $calculator = null
    ) {}

    public function process(Request $request): Response
    {
        if ($this->entityManager === null || $this->acl === null || $this->user === null) {
            throw new Forbidden('Authenticated invoice access is required.');
        }
        $data = (array) $request->getParsedBody();
        $opportunityId = trim((string) ($data['opportunityId'] ?? ''));
        if ($opportunityId === '') {
            throw new BadRequest('Opportunity ID is required.');
        }

        $opportunity = $this->entityManager->getEntityById('Opportunity', $opportunityId);
        if ($opportunity === null) {
            throw new NotFound('Opportunity not found.');
        }
        if (!$this->acl->checkEntityRead($opportunity)) {
            throw new Forbidden('Access denied to this opportunity.');
        }

        // The opportunity is the authorization boundary for its line items.
        // Item-level ACL may hide line items from the deal owner (for example,
        // imported items created by an administrator), but the invoice only
        // exposes computed totals, so it is safe to aggregate the parent's items.
        $subtotal = 0;
        $items = $this->entityManager->getRDBRepository('BidarDealItem')
            ->where(['opportunityId' => $opportunityId])
            ->find();
        foreach ($items as $item) {
            $lineTotal = $item->get('lineTotal');
            if (!is_numeric($lineTotal) || (float) $lineTotal < 0) {
                throw new BadRequest('Invalid deal item amount.');
            }
            $subtotal += (int) round((float) $lineTotal);
        }
        if ($subtotal === 0) {
            $subtotal = (int) round((float) ($opportunity->get('amount') ?? 0));
        }
        if ($subtotal < 1) {
            throw new BadRequest('A positive invoice subtotal is required.');
        }

        $customerDiscountPercent = $this->configuredCustomerDiscountPercent($opportunity);
        $globalDiscount = $this->boundedInteger($data['globalDiscount'] ?? 0, 'Global discount', 0, $subtotal);
        $taxPercent = $this->boundedInteger($data['taxPercent'] ?? 0, 'Tax percent', 0, 100);
        $calculation = ($this->calculator ?? new InvoiceCalculator())->calculate(
            $subtotal,
            $globalDiscount,
            $customerDiscountPercent,
            $taxPercent
        );

        $document = $this->entityManager->getNewEntity('BidarInvoiceDocument');
        if (!$this->acl->checkEntityCreate($document)) {
            throw new Forbidden('Access denied to create an invoice.');
        }
        $name = trim((string) ($data['name'] ?? ''));
        EntityFieldSetter::set($document, [
            'name' => $name === '' ? (string) ($opportunity->get('name') ?? 'پیش‌فاکتور') : mb_substr($name, 0, 150),
            'documentType' => 'Proforma',
            'status' => 'Issued',
            'opportunityId' => $opportunityId,
            ...$calculation,
            'customerDiscountPercent' => $customerDiscountPercent,
            'taxPercent' => $taxPercent,
            'assignedUserId' => $this->user->getId(),
        ]);
        $printSettings = $this->entityManager->getEntityById('Integration', 'BidarInvoicePrint');
        if ($printSettings !== null) {
            // Number allocation is a server-side, transactional concern. The
            // print-settings write endpoint remains restricted to administrators,
            // while every user allowed to create an invoice may consume a number.
            $allocation = (new InvoiceNumberAllocator())->allocate(
                max(1, (int) ($printSettings->get('nextNumber') ?? 1)),
                (string) ($printSettings->get('numberPrefix') ?? ''),
                0,
                is_array($printSettings->get('releasedNumbers')) ? $printSettings->get('releasedNumbers') : []
            );
            EntityFieldSetter::set($document, ['number' => $allocation['number'], 'numberLabel' => $allocation['numberLabel']]);
            EntityFieldSetter::set($printSettings, ['nextNumber' => $allocation['nextNumber'], 'releasedNumbers' => $allocation['releasedNumbers']]);
            $this->entityManager->getTransactionManager()->run(function () use ($document, $printSettings): void {
                $this->entityManager->saveEntity($document);
                $this->entityManager->saveEntity($printSettings);
            });
        } else {
            $this->entityManager->saveEntity($document);
        }

        return ResponseComposer::json([
            'id' => $document->getId(),
            'number' => $document->get('number'),
            'numberLabel' => $document->get('numberLabel'),
            'name' => $document->get('name'),
            'subtotal' => $calculation['subtotal'],
            'taxAmount' => $calculation['taxAmount'],
            'total' => $calculation['total'],
        ])->setStatus(201);
    }

    private function boundedInteger(mixed $value, string $label, int $minimum, int $maximum): int
    {
        if (!is_numeric($value) || (float) $value !== (float) (int) $value) {
            throw new BadRequest("{$label} must be an integer.");
        }
        $integer = (int) $value;
        if ($integer < $minimum || $integer > $maximum) {
            throw new BadRequest("{$label} is out of range.");
        }
        return $integer;
    }

    private function configuredCustomerDiscountPercent(\Espo\ORM\Entity $opportunity): int
    {
        $contactId = trim((string) ($opportunity->get('contactId') ?? ''));
        if ($contactId !== '') {
            $contact = $this->entityManager->getEntityById('Contact', $contactId);
            if ($contact !== null) {
                if (!$this->acl->checkEntityRead($contact)) throw new Forbidden('Access denied to the invoice customer.');
                $discount = (int) round((float) ($contact->get('customerDiscountPercent') ?? 0));
                if ($discount > 0) return min(100, max(0, $discount));
            }
        }
        $accountId = trim((string) ($opportunity->get('accountId') ?? ''));
        if ($accountId !== '') {
            $account = $this->entityManager->getEntityById('Account', $accountId);
            if ($account !== null) {
                if (!$this->acl->checkEntityRead($account)) throw new Forbidden('Access denied to the invoice customer account.');
                return min(100, max(0, (int) round((float) ($account->get('customerDiscountPercent') ?? 0))));
            }
        }
        return 0;
    }
}
