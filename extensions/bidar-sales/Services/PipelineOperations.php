<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use DomainException;

final class PipelineOperations
{
    /** @param array{id:string, pipelineId:string, mappedStatus:string, probability?:int|float|null} $stage
     * @return array{pipelineId:string, pipelineStageId:string, stage:string, probability?:int|float}
     */
    public function movePayload(string $sourcePipelineId, string $targetPipelineId, string $targetStageId, array $stage): array
    {
        if ($targetPipelineId === '' || $targetPipelineId === $sourcePipelineId) {
            throw new DomainException('Choose a different destination pipeline.');
        }
        if ($targetStageId === '' || ($stage['id'] ?? '') !== $targetStageId || ($stage['pipelineId'] ?? '') !== $targetPipelineId) {
            throw new DomainException('The target stage must belong to the destination pipeline.');
        }
        $mappedStatus = trim((string) ($stage['mappedStatus'] ?? ''));
        if ($mappedStatus === '') {
            throw new DomainException('The target stage must map to an opportunity status.');
        }
        $payload = ['pipelineId' => $targetPipelineId, 'pipelineStageId' => $targetStageId, 'stage' => $mappedStatus];
        if (isset($stage['probability']) && is_numeric($stage['probability'])) {
            $payload['probability'] = max(0, min(100, $stage['probability']));
        }
        return $payload;
    }

    /** @return array{pipelineId:string, pipelineStageId:string, stage:string} */
    public function migrationPayload(string $sourcePipelineId, string $targetPipelineId, string $sourceStageId, string $targetStageId, string $mappedStatus): array
    {
        if ($sourcePipelineId === '' || $sourcePipelineId !== $targetPipelineId || $sourceStageId === '' || $targetStageId === '' || $sourceStageId === $targetStageId || trim($mappedStatus) === '') {
            throw new DomainException('Stage migration must target another stage in the same pipeline.');
        }
        return ['pipelineId' => $sourcePipelineId, 'pipelineStageId' => $targetStageId, 'stage' => $mappedStatus];
    }

    /** @param list<string> $orderedIds @param list<string> $existingIds @return array<string, int> */
    public function reorder(string $pipelineId, array $orderedIds, array $existingIds): array
    {
        if ($pipelineId === '' || count($orderedIds) !== count($existingIds) || count(array_unique($orderedIds)) !== count($orderedIds)) {
            throw new DomainException('The stage order must contain every stage exactly once.');
        }
        $expected = $existingIds;
        $actual = $orderedIds;
        sort($expected);
        sort($actual);
        if ($expected !== $actual) throw new DomainException('The stage order contains a stage from another pipeline.');
        $orderMap = [];
        foreach ($orderedIds as $index => $id) $orderMap[$id] = $index + 1;
        return $orderMap;
    }
}
