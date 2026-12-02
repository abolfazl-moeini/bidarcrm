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
use Espo\Modules\BidarSales\Services\PipelineOperations;
use Espo\ORM\EntityManager;

final class PostMoveOpportunityPipeline implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Acl $acl = null,
        private ?User $user = null,
        private ?PipelineOperations $operations = null
    ) {}

    public function process(Request $request): Response
    {
        if ($this->entityManager === null || $this->acl === null || $this->user === null) throw new Forbidden('Authentication is required.');
        $dealId = (string) $request->getRouteParam('id');
        $data = (array) $request->getParsedBody();
        $pipelineId = trim((string) ($data['targetPipelineId'] ?? ''));
        $stageId = trim((string) ($data['targetStageId'] ?? ''));
        if ($dealId === '' || $pipelineId === '' || $stageId === '') throw new BadRequest('Deal, destination pipeline, and destination stage are required.');

        $deal = $this->entityManager->getEntityById('Opportunity', $dealId);
        if ($deal === null) throw new NotFound('Opportunity not found.');
        if (!$this->acl->checkEntityEdit($deal)) throw new Forbidden('Access denied to this opportunity.');
        $pipeline = $this->entityManager->getEntityById('Pipeline', $pipelineId);
        $stage = $this->entityManager->getEntityById('PipelineStage', $stageId);
        if ($pipeline === null || $stage === null) throw new NotFound('Destination pipeline or stage not found.');
        if (!$this->acl->checkEntityRead($pipeline) || !$this->acl->checkEntityRead($stage)) throw new Forbidden('Access denied to the destination pipeline.');

        try {
            $payload = ($this->operations ?? new PipelineOperations())->movePayload(
                (string) ($deal->get('pipelineId') ?? ''),
                $pipelineId,
                $stageId,
                [
                    'id' => (string) $stage->getId(),
                    'pipelineId' => (string) $stage->get('pipelineId'),
                    'mappedStatus' => (string) $stage->get('mappedStatus'),
                    'probability' => $stage->get('probability'),
                ]
            );
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }
        \Espo\Modules\BidarSales\Services\EntityFieldSetter::set($deal, $payload);
        $this->entityManager->saveEntity($deal);
        return ResponseComposer::json(['id' => $deal->getId(), 'pipelineId' => $pipelineId, 'pipelineStageId' => $stageId]);
    }
}
