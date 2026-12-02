<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Modules\BidarSales\Services\ContactRelatedExportService;
use Espo\ORM\Entity;
use Espo\ORM\EntityCollection;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use PHPUnit\Framework\TestCase;

final class ContactRelatedExportServiceTest extends TestCase
{
    public function testCollectsUniqueAclVisibleActivitiesAndNotes(): void
    {
        $contact = $this->entity('contact-1', []);
        $activity = $this->entity('task-1', ['name' => 'پیگیری تماس']);
        $note = $this->entity('note-1', ['post' => "یادداشت\n نمونه"]);
        $taskQuery = $this->createMock(RDBSelectBuilder::class);
        $taskQuery->method('where')->willReturnSelf();
        $taskQuery->method('find')->willReturnOnConsecutiveCalls(new EntityCollection([$activity]), new EntityCollection([$activity]));
        $taskRepo = $this->createMock(RDBRepository::class);
        $taskRepo->method('where')->willReturn($taskQuery);
        $noteQuery = $this->createMock(RDBSelectBuilder::class);
        $noteQuery->method('where')->willReturnSelf();
        $noteQuery->method('find')->willReturnOnConsecutiveCalls(new EntityCollection([$note]), new EntityCollection([$note]));
        $noteRepo = $this->createMock(RDBRepository::class);
        $noteRepo->method('where')->willReturn($noteQuery);
        $em = $this->createMock(EntityManager::class);
        $em->method('getRDBRepository')->willReturnMap([['Task', $taskRepo], ['Note', $noteRepo]]);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityRead')->willReturn(true);

        $result = (new ContactRelatedExportService($em, $acl))->collect($contact);

        self::assertSame('پیگیری تماس', $result['activities']);
        self::assertSame('یادداشت نمونه', $result['notes']);
    }

    private function entity(string $id, array $values): Entity
    {
        $entity = $this->createMock(Entity::class);
        $entity->method('getId')->willReturn($id);
        $entity->method('get')->willReturnCallback(static fn (string $field) => $values[$field] ?? null);
        return $entity;
    }
}
