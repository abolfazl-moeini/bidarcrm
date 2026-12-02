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

final class PostPipelineStageMigration implements Action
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
        $sourceStageId = (string) $request->getRouteParam('id');
        $targetStageId = trim((string) (((array) $request->getParsedBody())['targetStageId'] ?? ''));
        if ($sourceStageId === '' || $targetStageId === '') throw new BadRequest('Source and destination stages are required.');
        $source = $this->entityManager->getEntityById('PipelineStage', $sourceStageId);
        $target = $this->entityManager->getEntityById('PipelineStage', $targetStageId);
        if ($source === null || $target === null) throw new NotFound('Pipeline stage not found.');
        if (!$this->acl->checkEntityEdit($source) || !$this->acl->checkEntityDelete($source) || !$this->acl->checkEntityRead($target)) {
            throw new Forbidden('Access denied to the pipeline stage.');
        }
        $pipelineId = (string) $source->get('pipelineId');
        try {
            $payload = ($this->operations ?? new PipelineOperations())->migrationPayload(
                $pipelineId,
                (string) $target->get('pipelineId'),
                $sourceStageId,
                $targetStageId,
                (string) $target->get('mappedStatus')
            );
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }

        $deals = $this->entityManager->getRDBRepository('Opportunity')->where(['pipelineStageId' => $sourceStageId])->find();
        foreach ($deals as $deal) {
            if (!$this->acl->checkEntityEdit($deal)) throw new Forbidden('Cannot migrate every deal currently in this stage.');
        }
        $this->entityManager->getTransactionManager()->run(function () use ($deals, $payload): void {
            foreach ($deals as $deal) {
                \Espo\Modules\BidarSales\Services\EntityFieldSetter::set($deal, $payload);
                $this->entityManager->saveEntity($deal);
            }
        });
        return ResponseComposer::json(['migrated' => count($deals), 'targetStageId' => $targetStageId]);
    }
}
