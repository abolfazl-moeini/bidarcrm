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
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

final class PostInvoicePrintSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'edit')) throw new Forbidden('Invoice print settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarInvoicePrint');
        if (!$integration) throw new NotFound('Invoice print settings are not initialized.');
        if (!$this->acl->checkEntityEdit($integration)) throw new Forbidden('Access denied to invoice print settings.');
        $data = (array) $request->getParsedBody();
        $orientation = $data['orientation'] ?? null;
        $numberPrefix = $data['numberPrefix'] ?? '';
        $nextNumber = filter_var($data['nextNumber'] ?? null, FILTER_VALIDATE_INT);
        if (!is_bool($data['bordered'] ?? null) || !in_array($orientation, ['portrait', 'landscape'], true) || !is_string($numberPrefix) || strlen($numberPrefix) > 20 || $nextNumber === false || $nextNumber < 1) throw new BadRequest('Invalid invoice print settings.');
        $currentNextNumber = max(1, (int) ($integration->get('nextNumber') ?? 1));
        if ($nextNumber < $currentNextNumber) throw new BadRequest('The next invoice number cannot move backwards.');
        EntityFieldSetter::set($integration, ['bordered' => $data['bordered'], 'orientation' => $orientation, 'numberPrefix' => $numberPrefix, 'nextNumber' => $nextNumber]);
        $this->entityManager->saveEntity($integration);
        return ResponseComposer::json(['success' => true]);
    }
}
