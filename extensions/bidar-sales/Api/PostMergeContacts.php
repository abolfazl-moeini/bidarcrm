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
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\ContactMergeService;
use Espo\ORM\EntityManager;

final class PostMergeContacts implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Acl $acl = null,
        private ?User $user = null,
        private ?ContactMergeService $service = null,
    ) {}

    public function process(Request $request): Response
    {
        if ($this->entityManager === null || $this->acl === null || $this->user === null || $this->user->isSystem()) {
            throw new Forbidden('Authentication is required.');
        }
        if (!$this->acl->checkScope('Contact', 'delete')) throw new Forbidden('Access denied to merge contacts.');
        $data = $request->getParsedBody();
        if ($data instanceof \stdClass) $data = get_object_vars($data);
        if (!is_array($data)) throw new BadRequest('Merge request must be an object.');
        $primaryId = $data['primaryId'] ?? null;
        $duplicateIds = $data['duplicateIds'] ?? null;
        if (!is_string($primaryId) || !is_array($duplicateIds) || !array_is_list($duplicateIds) || $duplicateIds === [] || count($duplicateIds) > 10) {
            throw new BadRequest('A surviving contact and one to ten duplicate contacts are required.');
        }
        foreach ($duplicateIds as $id) {
            if (!is_string($id)) throw new BadRequest('Duplicate contact identifiers must be strings.');
        }

        try {
            $service = $this->service ?? new ContactMergeService($this->entityManager, $this->acl);
            return ResponseComposer::json($service->merge($primaryId, $duplicateIds));
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }
    }
}
