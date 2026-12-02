<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Modules\BidarIran\Api\PostSmsDeliveryWebhook;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use PHPUnit\Framework\TestCase;

final class PostSmsDeliveryWebhookTest extends TestCase
{
    public function testSignedDeliveryReceiptUpdatesSentMessageStatus(): void
    {
        $secret = 'sms-webhook-secret-at-least-16';
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnCallback(static fn (string $field) => ['enabled' => true, 'hmacSecret' => $secret][$field] ?? null);
        $message = $this->createMock(Entity::class);
        $message->method('get')->willReturnCallback(static fn (string $field) => ['status' => 'sent'][$field] ?? null);
        $message->expects($this->once())->method('set')->with('status', 'delivered')->willReturnSelf();
        $query = $this->createMock(RDBSelectBuilder::class);
        $query->method('findOne')->willReturn($message);
        $repository = $this->createMock(RDBRepository::class);
        $repository->method('where')->with(['providerMessageId' => 'provider-1'])->willReturn($query);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->with('Integration', 'BidarSms')->willReturn($integration);
        $entityManager->method('getRDBRepository')->with('BidarSmsMessage')->willReturn($repository);
        $entityManager->expects($this->once())->method('saveEntity')->with($message);
        $timestamp = (string) time();
        $rawBody = '{"providerMessageId":"provider-1","status":"delivered"}';
        $request = $this->createMock(Request::class);
        $request->method('getHeader')->willReturnCallback(static fn (string $name) => match ($name) { 'X-Bidar-Sms-Timestamp' => $timestamp, 'X-Bidar-Sms-Signature' => hash_hmac('sha256', $timestamp . '.' . $rawBody, $secret), default => null });
        $request->method('getBodyContents')->willReturn($rawBody);
        $request->method('getParsedBody')->willReturn((object) ['providerMessageId' => 'provider-1', 'status' => 'delivered']);

        $payload = json_decode((string) (new PostSmsDeliveryWebhook($entityManager))->process($request)->getBody(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(['updated' => true, 'status' => 'delivered'], $payload);
    }

    public function testRejectsUnsignedDeliveryReceipt(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnCallback(static fn (string $field) => ['enabled' => true, 'hmacSecret' => 'sms-webhook-secret-at-least-16'][$field] ?? null);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->willReturn($integration);
        $entityManager->expects($this->never())->method('getRDBRepository');
        $request = $this->createMock(Request::class);
        $request->method('getHeader')->willReturn(null);
        $request->method('getBodyContents')->willReturn('{}');
        $this->expectException(Forbidden::class);
        (new PostSmsDeliveryWebhook($entityManager))->process($request);
    }
}
