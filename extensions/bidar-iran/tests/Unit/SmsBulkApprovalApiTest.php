<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Entities\User;
use Espo\Modules\BidarIran\Api\PostSendSms;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class SmsBulkApprovalApiTest extends TestCase
{
    public function testCampaignAboveConfiguredThresholdQueuesForManagerApproval(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnCallback(static fn (string $field) => ['bulkApprovalEnabled' => true, 'bulkApprovalThreshold' => 1][$field] ?? null);
        $approval = $this->createMock(Entity::class);
        $approval->method('getId')->willReturn('approval-1');
        $approval->expects($this->exactly(6))->method('set')->willReturnCallback(static fn (string|array $field, mixed $value): Entity => $approval);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->with('Integration', 'BidarSms')->willReturn($integration);
        $entityManager->method('getNewEntity')->with('BidarSmsApproval')->willReturn($approval);
        $entityManager->expects($this->once())->method('saveEntity')->with($approval);
        $acl = $this->createMock(Acl::class);
        $acl->method('check')->willReturn(true);
        $acl->method('checkScope')->with('BidarSmsApproval', 'create')->willReturn(true);
        $acl->method('checkEntityCreate')->with($approval)->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $user->method('getId')->willReturn('admin-1');
        $service = $this->createMock(SmsCampaignService::class);
        $service->expects($this->never())->method('sendCampaign');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) [
            'message' => 'سلام',
            'recipients' => [(object) ['phoneNumber' => '09120000001'], (object) ['phoneNumber' => '09120000002']],
        ]);

        $payload = json_decode((string) (new PostSendSms($service, $entityManager, null, $acl, $user))->process($request)->getBody(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertTrue($payload['pendingApproval']);
        $this->assertSame('approval-1', $payload['approvalId']);
        $this->assertSame(2, $payload['total']);
    }
}
