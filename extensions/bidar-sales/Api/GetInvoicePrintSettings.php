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
use Espo\ORM\EntityManager;

final class GetInvoicePrintSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        // Print layout metadata is not sensitive and is required by every user
        // who opens a deal's invoice panel. Integration is an internal scope with
        // ACL disabled, so require an authenticated user only.
        if (!$this->entityManager || !$this->user) throw new Forbidden('Invoice print settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarInvoicePrint');
        if (!$integration) throw new NotFound('Invoice print settings are not initialized.');
        $releasedNumbers = $integration->get('releasedNumbers');
        $releasedNumbers = is_array($releasedNumbers) ? array_values(array_unique(array_filter($releasedNumbers, static fn (mixed $number): bool => is_int($number) && $number > 0))) : [];
        sort($releasedNumbers, SORT_NUMERIC);
        return ResponseComposer::json(['bordered' => (bool) $integration->get('bordered'), 'orientation' => (string) ($integration->get('orientation') ?? 'portrait'), 'numberPrefix' => (string) ($integration->get('numberPrefix') ?? ''), 'nextNumber' => (int) ($integration->get('nextNumber') ?? 1), 'releasedNumbers' => $releasedNumbers]);
    }
}
