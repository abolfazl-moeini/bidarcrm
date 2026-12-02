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

final class PostReorderPipelineStages implements Action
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
        $pipelineId = (string) $request->getRouteParam('id');
        $data = (array) $request->getParsedBody();
        $orderedIds = $data['stageIds'] ?? null;
        if ($pipelineId === '' || !is_array($orderedIds) || !array_is_list($orderedIds) || array_filter($orderedIds, 'is_string') !== $orderedIds) {
            throw new BadRequest('A pipeline and ordered stage ID list are required.');
        }
        $pipeline = $this->entityManager->getEntityById('Pipeline', $pipelineId);
        if ($pipeline === null) throw new NotFound('Pipeline not found.');
        if (!$this->acl->checkEntityEdit($pipeline)) throw new Forbidden('Access denied to edit this pipeline.');
        $stages = $this->entityManager->getRDBRepository('PipelineStage')->where(['pipelineId' => $pipelineId])->find();
        $existingIds = [];
        $stageMap = [];
        foreach ($stages as $stage) {
            if (!$this->acl->checkEntityEdit($stage)) throw new Forbidden('Access denied to reorder pipeline stages.');
            $existingIds[] = (string) $stage->getId();
            $stageMap[(string) $stage->getId()] = $stage;
        }
        try {
            $orders = ($this->operations ?? new PipelineOperations())->reorder($pipelineId, $orderedIds, $existingIds);
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }
        $this->entityManager->getTransactionManager()->run(function () use ($orders, $stageMap): void {
            foreach ($orders as $id => $order) {
                $stage = $stageMap[$id];
                $stage->set('order', $order);
                $this->entityManager->saveEntity($stage);
            }
        });
        return ResponseComposer::json(['stageIds' => $orderedIds]);
    }
}
