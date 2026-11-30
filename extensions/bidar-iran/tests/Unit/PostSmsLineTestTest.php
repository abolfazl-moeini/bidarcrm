<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarIran\Api\PostSmsLineTest;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class PostSmsLineTestTest extends TestCase
{
    public function testAuthorizedTestDispatchesWithoutReturningApiKey(): void
    {
        $secret = 'line-secret-key';
        $line = $this->createMock(Entity::class);
        $line->method('get')->willReturnCallback(static fn (string $field) => ['provider' => 'Mediana', 'apiKey' => $secret, 'senderLine' => '10008000'][$field] ?? null);
        $line->method('getId')->willReturn('line-1');
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->with('BidarSmsLine', 'line-1')->willReturn($line);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarSmsLine', 'read')->willReturn(true);
        $acl->method('checkEntityRead')->with($line)->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $dispatch = function (string $provider, string $apiKey, string $senderLine, string $phone, string $message) use ($secret): bool {
            $this->assertSame('Mediana', $provider);
            $this->assertSame($secret, $apiKey);
            $this->assertSame('10008000', $senderLine);
            $this->assertSame('09120000000', $phone);
            $this->assertSame('BidarCRM test SMS', $message);
            return true;
        };

        $payload = json_decode((string) (new PostSmsLineTest($entityManager, $acl, $user, $dispatch))->process($this->request(['id' => 'line-1', 'phone' => '09120000000']))->getBody(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(['success' => true, 'provider' => 'Mediana'], $payload);
        $this->assertArrayNotHasKey('apiKey', $payload);
    }

    public function testTestSendRequiresReadAccessToConfiguredLine(): void
    {
        $line = $this->createMock(Entity::class);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->willReturn($line);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityRead')->willReturn(false);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $this->expectException(Forbidden::class);
        (new PostSmsLineTest($entityManager, $acl, $user, static fn (): bool => true))->process($this->request(['id' => 'line-1', 'phone' => '09120000000']));
    }

    public function testProviderFailureReturnsStructuredFailureInsteadOfThrowing(): void
    {
        $line = $this->createMock(Entity::class);
        $line->method('get')->willReturnCallback(static fn (string $field) => ['provider' => 'Mediana', 'apiKey' => 'bad-key', 'senderLine' => '10008000'][$field] ?? null);
        $line->method('getId')->willReturn('line-9');
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->with('BidarSmsLine', 'line-9')->willReturn($line);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarSmsLine', 'read')->willReturn(true);
        $acl->method('checkEntityRead')->with($line)->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $dispatch = static function (): bool {
            throw new RuntimeException('provider rejected request');
        };

        $result = (new PostSmsLineTest($entityManager, $acl, $user, $dispatch))->process($this->request(['id' => 'line-9', 'phone' => '09120000000']));
        $this->assertSame(200, $result->getStatusCode());
        $payload = json_decode((string) $result->getBody(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertFalse($payload['success']);
        $this->assertSame('Mediana', $payload['provider']);
        $this->assertStringNotContainsString('bad-key', json_encode($payload));
    }

    /** @param array<string, mixed> $body */
    private function request(array $body): Request
    {
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) $body);
        return $request;
    }
}
