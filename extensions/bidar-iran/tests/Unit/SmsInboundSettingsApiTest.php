<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarIran\Api\GetSmsInboundSettings;
use Espo\Modules\BidarIran\Api\PostSmsInboundSettings;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class SmsInboundSettingsApiTest extends TestCase
{
    public function testSettingsReturnOnlyMaskedHmacSecretAndSaveNewSecret(): void
    {
        $values = ['enabled' => false, 'hmacSecret' => 'stored-secret-value'];
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnCallback(static fn (string $field) => $values[$field] ?? null);
        $integration->method('set')->willReturnCallback(static function (string|array $field, mixed $value = null) use (&$values, $integration): Entity {
            foreach (is_array($field) ? $field : [$field => $value] as $key => $item) $values[$key] = $item;
            return $integration;
        });
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->with('Integration', 'BidarSms')->willReturn($integration);
        $entityManager->expects($this->once())->method('saveEntity')->with($integration);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityRead')->willReturn(true);
        $acl->method('checkEntityEdit')->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);

        $getPayload = json_decode((string) (new GetSmsInboundSettings($entityManager, $acl, $user))->process($this->request([]))->getBody(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame('••••••••', $getPayload['hmacSecretMasked']);
        $this->assertArrayNotHasKey('hmacSecret', $getPayload);

        $postPayload = json_decode((string) (new PostSmsInboundSettings($entityManager, $acl, $user))->process($this->request(['enabled' => true, 'hmacSecret' => 'new-long-signing-secret', 'bulkApprovalEnabled' => true, 'bulkApprovalThreshold' => 10]))->getBody(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertTrue($postPayload['enabled']);
        $this->assertTrue($postPayload['bulkApprovalEnabled']);
        $this->assertSame(10, $postPayload['bulkApprovalThreshold']);
        $this->assertSame('new-long-signing-secret', $values['hmacSecret']);
        $this->assertTrue($values['bulkApprovalEnabled']);
        $this->assertSame(10, $values['bulkApprovalThreshold']);
        $this->assertStringNotContainsString('new-long-signing-secret', json_encode($postPayload, JSON_THROW_ON_ERROR));
    }

    public function testSettingsRequireIntegrationEditAccess(): void
    {
        $integration = $this->createMock(Entity::class);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->willReturn($integration);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityEdit')->willReturn(false);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $this->expectException(Forbidden::class);
        (new PostSmsInboundSettings($entityManager, $acl, $user))->process($this->request(['enabled' => true]));
    }

    public function testRejectsShortSigningSecret(): void
    {
        $integration = $this->createMock(Entity::class);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->willReturn($integration);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityEdit')->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $this->expectException(BadRequest::class);
        (new PostSmsInboundSettings($entityManager, $acl, $user))->process($this->request(['enabled' => true, 'hmacSecret' => 'short']));
    }

    public function testCannotEnableInboundWebhookBeforeSecretIsConfigured(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->with('hmacSecret')->willReturn('');
        $integration->expects($this->never())->method('set');
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->willReturn($integration);
        $entityManager->expects($this->never())->method('saveEntity');
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityEdit')->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $this->expectException(BadRequest::class);
        (new PostSmsInboundSettings($entityManager, $acl, $user))->process($this->request(['enabled' => true]));
    }

    /** @param array<string, mixed> $body */
    private function request(array $body): Request
    {
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) $body);
        return $request;
    }
}
