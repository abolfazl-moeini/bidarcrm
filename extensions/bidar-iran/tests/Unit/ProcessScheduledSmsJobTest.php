<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Modules\BidarIran\Jobs\ProcessScheduledSms;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\ORM\Entity;
use Espo\ORM\EntityCollection;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use PHPUnit\Framework\TestCase;

final class ProcessScheduledSmsJobTest extends TestCase
{
    public function testJobProcessesOnlyDueScheduledMessages(): void
    {
        $message = $this->createMock(Entity::class);
        $query = $this->createMock(RDBSelectBuilder::class);
        $query->expects($this->once())->method('limit')->with(0, 100)->willReturnSelf();
        $query->method('find')->willReturn(new EntityCollection([$message]));
        $repository = $this->createMock(RDBRepository::class);
        $repository->expects($this->once())->method('where')->with($this->callback(static function (array $where): bool {
            return ($where['status'] ?? null) === 'scheduled' && isset($where['scheduledAt<=']) && is_string($where['scheduledAt<=']);
        }))->willReturn($query);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getRDBRepository')->with('BidarSmsMessage')->willReturn($repository);
        $service = $this->createMock(SmsCampaignService::class);
        $service->expects($this->once())->method('processScheduledSms')->with($message);

        (new ProcessScheduledSms($entityManager, $service))->run();
    }
}
