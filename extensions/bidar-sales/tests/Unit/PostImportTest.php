<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostImport;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use Espo\ORM\TransactionManager;
use PHPUnit\Framework\TestCase;

final class PostImportTest extends TestCase
{
    public function testImportRequiresAuthenticatedUserAndNeverExposesPublicRoute(): void
    {
        $action = new PostImport();
        $request = $this->createMock(Request::class);
        $this->expectException(Forbidden::class);
        $action->process($request);
    }

    public function testRejectsInvalidRowsBeforeCheckingCreatePermissions(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->expects(self::never())->method('checkScope');
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::never())->method('getNewEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['entityType' => 'User', 'rows' => [['name' => 'admin']]]);

        $this->expectException(BadRequest::class);
        (new PostImport($manager, $acl, $user))->process($request);
    }

    public function testChecksCreateScopeBeforeWritingAnyRows(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->expects(self::once())->method('checkScope')->with('Contact', 'create')->willReturn(false);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::never())->method('getNewEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['entityType' => 'Contact', 'rows' => [['lastName' => 'رضایی', 'phoneNumber' => '09123456789']]]);

        $this->expectException(Forbidden::class);
        (new PostImport($manager, $acl, $user))->process($request);
    }

    public function testRouteRequiresAuthentication(): void
    {
        $routes = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Resources/routes.json'), true);
        $route = array_values(array_filter($routes, static fn (array $item): bool => ($item['route'] ?? '') === '/BidarImport'))[0] ?? null;
        self::assertIsArray($route);
        self::assertSame('post', $route['method']);
        self::assertFalse($route['noAuth'] ?? false);
    }

    public function testCreatesRowsInsideOneTransactionAndReturnsCounts(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('Contact', 'create')->willReturn(true);
        $acl->method('checkEntityCreate')->willReturn(true);
        $record = $this->createMock(Entity::class);
        $setValues = [];
        $record->expects(self::exactly(2))->method('set')->willReturnCallback(static function (string $field, mixed $value) use (&$setValues, $record): Entity { $setValues[$field] = $value; return $record; });
        $record->method('getId')->willReturn('contact-1');
        $log = $this->createMock(Entity::class);
        $log->expects(self::exactly(8))->method('set')->willReturnSelf();
        $log->method('getId')->willReturn('import-log-1');
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::exactly(2))->method('getNewEntity')->willReturnCallback(static fn (string $type): Entity => $type === 'Contact' ? $record : $log);
        $manager->expects(self::exactly(2))->method('saveEntity');
        $transactions = $this->createMock(TransactionManager::class);
        $transactions->expects(self::once())->method('run')->willReturnCallback(static fn (callable $work) => $work());
        $manager->method('getTransactionManager')->willReturn($transactions);
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) [
            'entityType' => 'Contact', 'duplicateStrategy' => 'duplicate',
            'rows' => [(object) ['lastName' => 'رضایی', 'phoneNumber' => '۰۹۱۲۳۴۵۶۷۸۹']],
        ]);

        $response = (new PostImport($manager, $acl, $user))->process($request);
        self::assertSame(201, $response->getStatusCode());
        self::assertSame(['lastName' => 'رضایی', 'phoneNumber' => '09123456789'], $setValues);
    }

    public function testMultiEntityRowsCreateLinkedRecordsInOneTransaction(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityCreate')->willReturn(true);
        $account = $this->createMock(Entity::class);
        $contact = $this->createMock(Entity::class);
        $log = $this->createMock(Entity::class);
        $account->method('getId')->willReturn('account-1');
        $contact->method('getId')->willReturn('contact-1');
        $log->method('getId')->willReturn('log-1');
        $accountValues = $contactValues = [];
        $account->expects(self::once())->method('set')->with('name', 'شرکت نمونه')->willReturnCallback(static function (string $key, mixed $value) use (&$accountValues, $account): Entity { $accountValues[$key] = $value; return $account; });
        $contact->expects(self::exactly(3))->method('set')->willReturnCallback(static function (string $key, mixed $value) use (&$contactValues, $contact): Entity { $contactValues[$key] = $value; return $contact; });
        $log->expects(self::exactly(8))->method('set')->willReturnSelf();
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::exactly(3))->method('getNewEntity')->willReturnCallback(static fn (string $type): Entity => match ($type) { 'Account' => $account, 'Contact' => $contact, default => $log });
        $manager->expects(self::exactly(3))->method('saveEntity');
        $transactions = $this->createMock(TransactionManager::class);
        $transactions->expects(self::once())->method('run')->willReturnCallback(static fn (callable $work) => $work());
        $manager->method('getTransactionManager')->willReturn($transactions);
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) [
            'entityTypes' => ['Contact', 'Account'], 'duplicateStrategy' => 'duplicate',
            'rows' => [(object) ['Account' => (object) ['name' => 'شرکت نمونه'], 'Contact' => (object) ['lastName' => 'رضایی', 'phoneNumber' => '09123456789']]],
        ]);

        $response = (new PostImport($manager, $acl, $user))->process($request);
        self::assertSame(['name' => 'شرکت نمونه'], $accountValues);
        self::assertSame(['lastName' => 'رضایی', 'phoneNumber' => '09123456789', 'accountId' => 'account-1'], $contactValues);
        self::assertSame(201, $response->getStatusCode());
    }

    public function testInvalidRowsAreLoggedAndValidRowsStillImport(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityCreate')->willReturn(true);
        $record = $this->createMock(Entity::class);
        $record->expects(self::exactly(2))->method('set')->willReturnSelf();
        $record->method('getId')->willReturn('contact-1');
        $log = $this->createMock(Entity::class);
        $logValues = [];
        $log->expects(self::exactly(8))->method('set')->willReturnCallback(static function (string $key, mixed $value) use (&$logValues, $log): Entity { $logValues[$key] = $value; return $log; });
        $log->method('getId')->willReturn('log-partial');
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::exactly(2))->method('getNewEntity')->willReturnCallback(static fn (string $type): Entity => $type === 'Contact' ? $record : $log);
        $manager->expects(self::exactly(2))->method('saveEntity');
        $transactions = $this->createMock(TransactionManager::class);
        $transactions->method('run')->willReturnCallback(static fn (callable $work) => $work());
        $manager->method('getTransactionManager')->willReturn($transactions);
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) [
            'entityType' => 'Contact', 'rows' => [
                ['lastName' => 'رضایی', 'phoneNumber' => '09123456789'],
                ['lastName' => 'مرادی', 'phoneNumber' => '9E+09'],
            ],
        ]);

        $response = (new PostImport($manager, $acl, $user))->process($request);
        self::assertSame('Partial', $logValues['status']);
        self::assertSame(2, $logValues['totalRows']);
        self::assertStringContainsString('scientific notation', $logValues['errorDetails']);
        self::assertSame(201, $response->getStatusCode());
    }
}
