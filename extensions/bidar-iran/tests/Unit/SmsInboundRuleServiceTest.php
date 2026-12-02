<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Modules\BidarIran\Services\SmsInboundRuleService;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Modules\BidarIran\Api\PostSmsInboundWebhook;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use Espo\ORM\EntityCollection;
use Espo\ORM\Repository\RDBRepository;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use PHPUnit\Framework\TestCase;

final class SmsInboundRuleServiceTest extends TestCase
{
    public function testMatchesFirstActiveKeywordRuleCaseInsensitively(): void
    {
        $service = new SmsInboundRuleService();
        $reply = $service->findReply('STOP لطفاً', [
            ['keyword' => 'help', 'replyText' => 'راهنما', 'isActive' => true],
            ['keyword' => 'stop', 'replyText' => 'لغو شد', 'isActive' => true],
            ['keyword' => 'stop', 'replyText' => 'قانون غیرفعال', 'isActive' => false],
        ]);

        $this->assertSame('لغو شد', $reply);
    }

    public function testDoesNotMatchEmptyKeywordsOrEmptyReplies(): void
    {
        $service = new SmsInboundRuleService();
        $reply = $service->findReply('سلام', [
            ['keyword' => '', 'replyText' => 'هر پیامی', 'isActive' => true],
            ['keyword' => 'سلام', 'replyText' => ' ', 'isActive' => true],
        ]);

        $this->assertNull($reply);
    }

    public function testReturnsMatchedRuleActionsAlongsideReply(): void
    {
        $service = new SmsInboundRuleService();
        $rule = $service->findMatchingRule('یک', [
            ['keyword' => 'یک', 'replyText' => 'ثبت شد', 'matchType' => 'exact', 'isActive' => true, 'addSender' => true],
        ]);
        $this->assertSame('ثبت شد', $rule['replyText']);
        $this->assertTrue($rule['addSender']);
    }

    public function testRejectsInboundWebhookWithoutValidSignatureBeforePersisting(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnCallback(static fn (string $field) => match ($field) {
            'enabled' => true,
            'hmacSecret' => 'signing-secret',
            default => null,
        });
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->expects($this->once())->method('getEntityById')->with('Integration', 'BidarSms')->willReturn($integration);
        $entityManager->expects($this->never())->method('getNewEntity');
        $request = $this->createMock(Request::class);
        $request->method('getHeader')->willReturn(null);
        $request->method('getBodyContents')->willReturn('{"phone":"09120000000","message":"سلام"}');

        $this->expectException(Forbidden::class);
        (new PostSmsInboundWebhook($entityManager))->process($request);
    }

    public function testValidInboundWebhookLogsMessageAndSendsMatchingAutomaticReply(): void
    {
        $secret = 'sms-hmac-secret-at-least-16';
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnCallback(static fn (string $field) => match ($field) { 'enabled' => true, 'hmacSecret' => $secret, default => null });
        $rule = $this->createMock(Entity::class);
        $rule->method('get')->willReturnCallback(static fn (string $field) => ['keyword' => 'STOP', 'replyText' => 'لغو شد', 'matchType' => 'contains', 'isActive' => true, 'addSender' => true][$field] ?? null);
        $rulesRepository = $this->createMock(RDBRepository::class);
        $rulesRepository->method('find')->willReturn(new EntityCollection([$rule]));
        $messageRepository = $this->createMock(RDBRepository::class);
        $dedupeQuery = $this->createMock(\Espo\ORM\Repository\RDBSelectBuilder::class);
        $dedupeQuery->method('findOne')->willReturn(null);
        $messageRepository->method('where')->willReturn($dedupeQuery);
        $contactQuery = $this->createMock(\Espo\ORM\Repository\RDBSelectBuilder::class);
        $contactQuery->method('findOne')->willReturn(null);
        $contactRepository = $this->createMock(RDBRepository::class);
        $contactRepository->method('where')->with(['phoneNumber' => '09120000000'])->willReturn($contactQuery);
        $contact = $this->createMock(Entity::class);
        $contact->method('getId')->willReturn('contact-1');
        $contact->expects($this->exactly(2))->method('set')->willReturnSelf();
        $messageEntity = $this->createMock(Entity::class);
        $messageEntity->expects($this->exactly(5))->method('set')->willReturnSelf();
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->with('Integration', 'BidarSms')->willReturn($integration);
        $entityManager->method('getNewEntity')->willReturnCallback(static fn (string $scope) => $scope === 'Contact' ? $contact : $messageEntity);
        $entityManager->method('getRDBRepository')->willReturnCallback(static fn (string $scope) => match ($scope) { 'BidarSmsMessage' => $messageRepository, 'Contact' => $contactRepository, default => $rulesRepository });
        $entityManager->expects($this->exactly(2))->method('saveEntity')->with($this->logicalOr($contact, $messageEntity));
        $campaignService = $this->createMock(SmsCampaignService::class);
        $campaignService->expects($this->once())->method('sendSms')->with('09120000000', 'لغو شد', 'contact-1')->willReturn(['success' => true]);

        $timestamp = (string) time();
        $query = ['phone' => '09120000000', 'message' => 'Please STOP', 'messageId' => 'provider-1'];
        ksort($query);
        $canonicalQuery = http_build_query($query, '', '&', PHP_QUERY_RFC3986);
        $rawBody = '';
        $signature = hash_hmac('sha256', $timestamp . '.' . $canonicalQuery, $secret);
        $request = $this->createMock(Request::class);
        $request->method('getHeader')->willReturnCallback(static fn (string $name) => match ($name) { 'X-Bidar-Sms-Timestamp' => $timestamp, 'X-Bidar-Sms-Signature' => $signature, default => null });
        $request->method('getBodyContents')->willReturn($rawBody);
        $request->method('getParsedBody')->willReturn(new \stdClass());
        $request->method('getQueryParams')->willReturn($query);

        $payload = json_decode((string) (new PostSmsInboundWebhook($entityManager, null, null, $campaignService))->process($request)->getBody(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(['received' => true, 'duplicate' => false, 'replySent' => true, 'contactId' => 'contact-1'], $payload);
    }
}
