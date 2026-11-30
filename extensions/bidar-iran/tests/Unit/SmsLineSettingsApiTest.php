<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarIran\Api\GetSmsLines;
use Espo\Modules\BidarIran\Api\PostSmsLine;
use Espo\ORM\Entity;
use Espo\ORM\EntityCollection;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\TransactionManager;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class SmsLineSettingsApiTest extends TestCase
{
    public function testGetListsMaskedCredentialsOnly(): void
    {
        $line = $this->line('line-1', ['name' => 'پشتیبانی', 'provider' => 'Kavenegar', 'apiKey' => 'secret-value', 'senderLine' => '10008000', 'isDefault' => true]);
        $repo = $this->createMock(RDBRepository::class);
        $repo->method('find')->willReturn(new EntityCollection([$line]));
        $em = $this->createMock(EntityManager::class);
        $em->method('getRDBRepository')->with('BidarSmsLine')->willReturn($repo);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarSmsLine', 'read')->willReturn(true);
        $acl->method('checkEntityRead')->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);

        $body = (string) (new GetSmsLines($em, $acl, $user))->process($this->request([]))->getBody();
        $payload = json_decode($body, true, 512, JSON_THROW_ON_ERROR);

        self::assertSame('••••••••', $payload['list'][0]['apiKeyMasked']);
        self::assertTrue($payload['list'][0]['hasApiKey']);
        self::assertArrayNotHasKey('apiKey', $payload['list'][0]);
        self::assertStringNotContainsString('secret-value', $body);
    }

    public function testPostStoresSecretAndReturnsOnlyMask(): void
    {
        $values = [];
        $line = $this->createMock(Entity::class);
        $line->method('isNew')->willReturn(true);
        $line->method('getId')->willReturn('line-new');
        $line->method('get')->willReturnCallback(static function (string $field) use (&$values) { return $values[$field] ?? null; });
        $line->method('set')->willReturnCallback(static function (string|array $field, mixed $value = null) use (&$values, $line): Entity {
            foreach (is_array($field) ? $field : [$field => $value] as $key => $item) $values[$key] = $item;
            return $line;
        });
        $repo = $this->createMock(RDBRepository::class);
        $repo->method('find')->willReturn(new EntityCollection([]));
        $transaction = $this->createMock(TransactionManager::class);
        $transaction->method('run')->willReturnCallback(static fn (callable $callback) => $callback());
        $em = $this->createMock(EntityManager::class);
        $em->method('getNewEntity')->with('BidarSmsLine')->willReturn($line);
        $em->method('getRDBRepository')->with('BidarSmsLine')->willReturn($repo);
        $em->method('getTransactionManager')->willReturn($transaction);
        $em->expects(self::once())->method('saveEntity')->with($line);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarSmsLine', 'create')->willReturn(true);
        $acl->method('checkEntityCreate')->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);

        $body = (string) (new PostSmsLine($em, $acl, $user))->process($this->request([
            'name' => 'پشتیبانی', 'provider' => 'Mediana', 'apiKey' => 'secret-value', 'senderLine' => '10008000', 'isDefault' => true,
        ]))->getBody();
        $payload = json_decode($body, true, 512, JSON_THROW_ON_ERROR);

        self::assertSame('secret-value', $values['apiKey']);
        self::assertSame('Mediana', $values['provider']);
        self::assertSame('Mediana', $payload['provider']);
        self::assertSame('••••••••', $payload['apiKeyMasked']);
        self::assertStringNotContainsString('secret-value', $body);
    }

    public function testPostDefaultLineDoesNotRequireAnIdBeforeFirstSave(): void
    {
        $values = [];
        $saved = false;
        $line = $this->createMock(Entity::class);
        $line->method('isNew')->willReturn(true);
        $line->method('getId')->willReturnCallback(static function () use (&$saved): string {
            if (!$saved) throw new RuntimeException('Entity ID is not set.');
            return 'line-new';
        });
        $line->method('get')->willReturnCallback(static function (string $field) use (&$values) { return $values[$field] ?? null; });
        $line->method('set')->willReturnCallback(static function (string|array $field, mixed $value = null) use (&$values, $line): Entity {
            foreach (is_array($field) ? $field : [$field => $value] as $key => $item) $values[$key] = $item;
            return $line;
        });
        $existing = $this->line('line-old', ['isDefault' => true]);
        $repo = $this->createMock(RDBRepository::class);
        $repo->method('find')->willReturn(new EntityCollection([$existing]));
        $transaction = $this->createMock(TransactionManager::class);
        $transaction->method('run')->willReturnCallback(static fn (callable $callback) => $callback());
        $em = $this->createMock(EntityManager::class);
        $em->method('getNewEntity')->with('BidarSmsLine')->willReturn($line);
        $em->method('getRDBRepository')->with('BidarSmsLine')->willReturn($repo);
        $em->method('getTransactionManager')->willReturn($transaction);
        $em->method('saveEntity')->willReturnCallback(static function () use (&$saved): bool { $saved = true; return true; });
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarSmsLine', 'create')->willReturn(true);
        $acl->method('checkEntityCreate')->willReturn(true);
        $acl->method('checkEntityEdit')->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);

        $body = (string) (new PostSmsLine($em, $acl, $user))->process($this->request([
            'name' => 'مدیانا', 'provider' => 'Mediana', 'apiKey' => 'secret-value', 'senderLine' => '5000100099', 'isDefault' => true,
        ]))->getBody();
        $payload = json_decode($body, true, 512, JSON_THROW_ON_ERROR);

        self::assertTrue($payload['isDefault']);
        self::assertSame('Mediana', $payload['provider']);
    }

    public function testGetRequiresSmsLineReadAccess(): void
    {
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(false);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $this->expectException(Forbidden::class);
        (new GetSmsLines($this->createMock(EntityManager::class), $acl, $user))->process($this->request([]));
    }

    private function line(string $id, array $values): Entity
    {
        $line = $this->createMock(Entity::class);
        $line->method('getId')->willReturn($id);
        $line->method('get')->willReturnCallback(static function (string $field) use (&$values) { return $values[$field] ?? null; });
        return $line;
    }

    private function request(array $body): Request
    {
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) $body);
        return $request;
    }
}
