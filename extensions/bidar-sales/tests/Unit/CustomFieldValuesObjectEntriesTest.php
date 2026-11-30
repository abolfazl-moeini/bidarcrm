<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\GetCustomFieldValues;
use Espo\Modules\BidarSales\Api\PostCustomFieldValues;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\EntityCollection;
use Espo\ORM\Repository\RDBSelectBuilder;
use Espo\ORM\TransactionManager;
use PHPUnit\Framework\TestCase;

/**
 * §10 — Espo hydrates jsonArray entries as objects in some contexts; the
 * custom-field value APIs must read both arrays and objects.
 */
final class CustomFieldValuesObjectEntriesTest extends TestCase
{
    private function definition(): Entity
    {
        $definition = $this->createMock(Entity::class);
        $definition->method('get')->with('showInSidebar')->willReturn(true);
        return $definition;
    }

    private function repository(Entity $definition): RDBRepository
    {
        $query = $this->createMock(RDBSelectBuilder::class);
        $query->method('findOne')->willReturn($definition);
        $repository = $this->createMock(RDBRepository::class);
        $repository->method('where')->willReturn($query);
        return $repository;
    }

    private function request(): Request
    {
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->willReturnMap([['entityType', 'Opportunity'], ['recordId', 'deal-1']]);
        return $request;
    }

    public function testGetReturnsValuesStoredAsObjects(): void
    {
        $record = $this->createMock(Entity::class);
        $record->method('get')->with('bidarCustomFieldValues')->willReturn([(object) ['fieldKey' => 'customPayType', 'value' => 'کارت به کارت']]);

        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->with('Opportunity', 'deal-1')->willReturn($record);
        $manager->method('getRDBRepository')->with('BidarCustomField')->willReturn($this->repository($this->definition()));

        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityRead')->willReturn(true);

        $result = (new GetCustomFieldValues($manager, $acl, $this->createMock(User::class)))->process($this->request());
        $payload = json_decode((string) $result->getBody(), true);

        $this->assertSame([['fieldKey' => 'customPayType', 'value' => 'کارت به کارت']], $payload['list']);
    }

    public function testPostPreservesObjectHydratedValuesWhileMerging(): void
    {
        $record = $this->createMock(Entity::class);
        $record->method('get')->with('bidarCustomFieldValues')->willReturn([(object) ['fieldKey' => 'customPayType', 'value' => 'نقدی']]);
        $saved = [];
        $record->method('set')->willReturnCallback(static function (string $field, mixed $value) use (&$saved, $record): Entity {
            $saved[$field] = $value;
            return $record;
        });

        $definitionPay = $this->createMock(Entity::class);
        $definitionPay->method('get')->willReturnMap([['fieldKey', 'customPayType'], ['fieldType', 'enum'], ['required', false], ['options', ['نقدی', 'کارت به کارت']]]);
        $definitionNote = $this->createMock(Entity::class);
        $definitionNote->method('get')->willReturnMap([['fieldKey', 'note2'], ['fieldType', 'varchar'], ['required', false], ['options', []]]);
        $query = $this->createMock(RDBSelectBuilder::class);
        $query->method('find')->willReturn(new EntityCollection([$definitionPay, $definitionNote]));
        $repository = $this->createMock(RDBRepository::class);
        $repository->method('where')->willReturn($query);

        $transactions = $this->createMock(TransactionManager::class);
        $transactions->method('run')->willReturnCallback(static fn (callable $callback) => $callback());

        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->with('Opportunity', 'deal-1')->willReturn($record);
        $manager->method('getRDBRepository')->with('BidarCustomField')->willReturn($repository);
        $manager->method('getTransactionManager')->willReturn($transactions);

        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityEdit')->willReturn(true);

        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->willReturnMap([['entityType', 'Opportunity'], ['recordId', 'deal-1']]);
        $request->method('getParsedBody')->willReturn((object) ['values' => ['note2' => 'یادداشت']]);

        (new PostCustomFieldValues($manager, $acl, $this->createMock(User::class)))->process($request);

        $entries = [];
        foreach (($saved['bidarCustomFieldValues'] ?? []) as $entry) $entries[$entry['fieldKey']] = $entry['value'];
        $this->assertSame('نقدی', $entries['customPayType'] ?? null, 'Object-hydrated existing value must be preserved.');
        $this->assertSame('یادداشت', $entries['note2'] ?? null);
    }
}
