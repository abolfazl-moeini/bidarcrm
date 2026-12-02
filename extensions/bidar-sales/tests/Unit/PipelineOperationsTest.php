<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use DomainException;
use PHPUnit\Framework\TestCase;
use Espo\Modules\BidarSales\Services\PipelineOperations;

final class PipelineOperationsTest extends TestCase
{
    public function testBuildsPipelineMovePayloadFromAnOwnedStage(): void
    {
        $payload = (new PipelineOperations())->movePayload('pipe-a', 'pipe-b', 'stage-b', [
            'id' => 'stage-b', 'pipelineId' => 'pipe-b', 'mappedStatus' => 'Proposal', 'probability' => 60,
        ]);
        $this->assertSame(['pipelineId' => 'pipe-b', 'pipelineStageId' => 'stage-b', 'stage' => 'Proposal', 'probability' => 60], $payload);
    }

    public function testRejectsStageOutsideDestinationPipeline(): void
    {
        $this->expectException(DomainException::class);
        (new PipelineOperations())->movePayload('pipe-a', 'pipe-b', 'stage-x', [
            'id' => 'stage-x', 'pipelineId' => 'pipe-c', 'mappedStatus' => 'Proposal',
        ]);
    }

    public function testBuildsStageMigrationUpdatesWithoutChangingPipeline(): void
    {
        $payload = (new PipelineOperations())->migrationPayload('pipe-a', 'pipe-a', 'stage-old', 'stage-new', 'Negotiation');
        $this->assertSame(['pipelineId' => 'pipe-a', 'pipelineStageId' => 'stage-new', 'stage' => 'Negotiation'], $payload);
    }

    public function testBuildsContiguousStageOrderOnlyWhenEveryStageAppearsOnce(): void
    {
        $this->assertSame(['stage-2' => 1, 'stage-1' => 2], (new PipelineOperations())->reorder('pipe-a', ['stage-2', 'stage-1'], ['stage-1', 'stage-2']));
        try {
            (new PipelineOperations())->reorder('pipe-a', ['stage-1', 'stage-1'], ['stage-1', 'stage-2']);
            $this->fail('Duplicate stage IDs must be rejected.');
        } catch (DomainException) {
            $this->assertTrue(true);
        }
    }
}
