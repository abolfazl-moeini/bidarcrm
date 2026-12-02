<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Exceptions\Forbidden;
use Espo\ORM\Entity;
use Espo\ORM\EntityCollection;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use Espo\ORM\Repository\RDBRelation;
use Espo\ORM\TransactionManager;
use Espo\Modules\BidarSales\Services\ContactMergeService;
use PHPUnit\Framework\TestCase;

final class ContactMergeServiceTest extends TestCase
{
    public function testRejectsSurvivorAmongDuplicatesAndRepeatedIds(): void
    {
        $service = new ContactMergeService($this->createMock(EntityManager::class), $this->createMock(Acl::class));
        foreach ([['survivor'], ['duplicate', 'duplicate']] as $ids) {
            try {
                $service->merge('survivor', $ids);
                self::fail('Invalid merge set was accepted.');
            } catch (\DomainException $exception) {
                self::assertNotSame('', $exception->getMessage());
            }
        }
    }

    public function testMergesDuplicateAndDeletesItWithinTransaction(): void
    {
        $survivor = $this->contact('survivor');
        $duplicate = $this->contact('duplicate');
        $transaction = $this->createMock(TransactionManager::class);
        $transaction->expects(self::once())->method('run')->willReturnCallback(static fn (callable $callback) => $callback());
        $noteQuery = $this->createMock(RDBSelectBuilder::class);
        $noteQuery->method('where')->willReturnSelf();
        $noteQuery->method('find')->willReturn(new EntityCollection([]));
        $noteRepo = $this->createMock(RDBRepository::class);
        $noteRepo->method('where')->willReturn($noteQuery);
        $taskQuery = $this->createMock(RDBSelectBuilder::class);
        $taskQuery->method('where')->willReturnSelf();
        $taskQuery->method('find')->willReturn(new EntityCollection([]));
        $taskRepo = $this->createMock(RDBRepository::class);
        $taskRepo->method('where')->willReturn($taskQuery);

        $em = $this->createMock(EntityManager::class);
        $em->method('getEntityById')->willReturnMap([
            ['Contact', 'survivor', $survivor],
            ['Contact', 'duplicate', $duplicate],
        ]);
        $em->method('getTransactionManager')->willReturn($transaction);
        $em->method('getRDBRepository')->willReturnMap([['Note', $noteRepo], ['Task', $taskRepo]]);
        $em->expects(self::once())->method('removeEntity')->with($duplicate);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityEdit')->willReturn(true);
        $acl->method('checkEntityDelete')->willReturn(true);

        $result = (new ContactMergeService($em, $acl))->merge('survivor', ['duplicate']);

        self::assertSame('survivor', $result['primaryId']);
        self::assertSame(['duplicate'], $result['mergedIds']);
        self::assertSame(['opportunities' => 0, 'activities' => 0, 'notes' => 0], $result['moved']);
    }

    public function testMovesOpportunityBeforeRemovingDuplicate(): void
    {
        $survivor = $this->contact('survivor');
        $duplicate = $this->contact('duplicate', ['opportunities']);
        $opportunity = $this->createMock(Entity::class);
        $source = $this->createMock(RDBRelation::class);
        $source->expects(self::once())->method('find')->willReturn(new EntityCollection([$opportunity]));
        $source->expects(self::once())->method('unrelate')->with($opportunity);
        $target = $this->createMock(RDBRelation::class);
        $target->expects(self::once())->method('relate')->with($opportunity);
        $transaction = $this->createMock(TransactionManager::class);
        $transaction->method('run')->willReturnCallback(static fn (callable $callback) => $callback());
        $noteQuery = $this->createMock(RDBSelectBuilder::class);
        $noteQuery->method('where')->willReturnSelf();
        $noteQuery->method('find')->willReturn(new EntityCollection([]));
        $noteRepo = $this->createMock(RDBRepository::class);
        $noteRepo->method('where')->willReturn($noteQuery);
        $taskQuery = $this->createMock(RDBSelectBuilder::class);
        $taskQuery->method('where')->willReturnSelf();
        $taskQuery->method('find')->willReturn(new EntityCollection([]));
        $taskRepo = $this->createMock(RDBRepository::class);
        $taskRepo->method('where')->willReturn($taskQuery);

        $em = $this->createMock(EntityManager::class);
        $em->method('getEntityById')->willReturnMap([['Contact', 'survivor', $survivor], ['Contact', 'duplicate', $duplicate]]);
        $em->method('getTransactionManager')->willReturn($transaction);
        $em->method('getRDBRepository')->willReturnMap([['Note', $noteRepo], ['Task', $taskRepo]]);
        $em->expects(self::exactly(2))->method('getRelation')->willReturnOnConsecutiveCalls($source, $target);
        $em->expects(self::once())->method('removeEntity')->with($duplicate);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityEdit')->willReturn(true);
        $acl->method('checkEntityDelete')->willReturn(true);

        $result = (new ContactMergeService($em, $acl))->merge('survivor', ['duplicate']);

        self::assertSame(1, $result['moved']['opportunities']);
    }

    public function testMovesActivitiesLinkedDirectlyAndAsContactChildren(): void
    {
        $survivor = $this->contact('survivor');
        $duplicate = $this->contact('duplicate');
        $taskValues = ['contactId' => 'duplicate', 'parentId' => 'opportunity-1', 'parentType' => 'Opportunity'];
        $task = $this->createMock(Entity::class);
        $task->method('getId')->willReturn('task-1');
        $task->method('get')->willReturnCallback(static fn (string $name) => $taskValues[$name] ?? null);
        $task->expects(self::once())->method('set')->with('contactId', 'survivor')->willReturnCallback(static function (string $name, string $value) use (&$taskValues, $task): Entity {
            $taskValues[$name] = $value;
            return $task;
        });
        $transaction = $this->createMock(TransactionManager::class);
        $transaction->method('run')->willReturnCallback(static fn (callable $callback) => $callback());
        $taskQuery = $this->createMock(RDBSelectBuilder::class);
        $taskQuery->method('where')->willReturnSelf();
        $taskQuery->method('find')->willReturnOnConsecutiveCalls(new EntityCollection([$task]), new EntityCollection([$task]));
        $taskRepo = $this->createMock(RDBRepository::class);
        $taskRepo->method('where')->willReturn($taskQuery);
        $noteQuery = $this->createMock(RDBSelectBuilder::class);
        $noteQuery->method('where')->willReturnSelf();
        $noteQuery->method('find')->willReturn(new EntityCollection([]));
        $noteRepo = $this->createMock(RDBRepository::class);
        $noteRepo->method('where')->willReturn($noteQuery);
        $em = $this->createMock(EntityManager::class);
        $em->method('getEntityById')->willReturnMap([['Contact', 'survivor', $survivor], ['Contact', 'duplicate', $duplicate]]);
        $em->method('getTransactionManager')->willReturn($transaction);
        $em->method('getRDBRepository')->willReturnMap([['Task', $taskRepo], ['Note', $noteRepo]]);
        $em->expects(self::once())->method('saveEntity')->with($task);
        $em->expects(self::once())->method('removeEntity')->with($duplicate);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityEdit')->willReturn(true);
        $acl->method('checkEntityDelete')->willReturn(true);

        $result = (new ContactMergeService($em, $acl))->merge('survivor', ['duplicate']);

        self::assertSame('survivor', $taskValues['contactId']);
        self::assertSame(1, $result['moved']['activities']);
    }

    private function contact(string $id, array $relations = []): Entity
    {
        $contact = $this->createMock(Entity::class);
        $contact->method('getId')->willReturn($id);
        $contact->method('hasRelation')->willReturnCallback(static fn (string $relation): bool => in_array($relation, $relations, true));
        return $contact;
    }
}
