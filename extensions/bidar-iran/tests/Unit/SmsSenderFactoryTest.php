<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Modules\BidarIran\Services\SmsSenderFactory;
use Espo\Modules\BidarIran\Sms\MedianaSender;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use PHPUnit\Framework\TestCase;

final class SmsSenderFactoryTest extends TestCase
{
    public function testBuildsTheConfiguredDefaultMedianaSender(): void
    {
        $line = $this->createMock(Entity::class);
        $line->method('get')->willReturnCallback(static fn (string $field) => ['provider' => 'Mediana', 'apiKey' => 'mediana-api-key', 'senderLine' => '10008000'][$field] ?? null);
        $query = $this->createMock(RDBSelectBuilder::class);
        $query->method('findOne')->willReturn($line);
        $repository = $this->createMock(RDBRepository::class);
        $repository->method('where')->with(['isDefault' => true])->willReturn($query);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getRDBRepository')->with('BidarSmsLine')->willReturn($repository);

        $sender = (new SmsSenderFactory())->create($entityManager);
        $this->assertInstanceOf(MedianaSender::class, $sender);
    }
}
