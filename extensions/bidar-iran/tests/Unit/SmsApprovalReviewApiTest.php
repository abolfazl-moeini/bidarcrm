<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarIran\Api\PostSmsApprovalReview;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class SmsApprovalReviewApiTest extends TestCase
{
    public function testManagerApprovalDispatchesCampaignAndSavesCounts(): void
    {
        $values = ['status' => 'pending', 'recipientsJson' => '[{"phoneNumber":"09120000000"}]', 'message' => 'سلام'];
        $approval = $this->createMock(Entity::class);
        $approval->method('get')->willReturnCallback(static fn (string $field) => $values[$field] ?? null);
        $approval->method('set')->willReturnCallback(static function (string|array $field, mixed $value) use (&$values, $approval): Entity { foreach (is_array($field) ? $field : [$field => $value] as $key => $item) $values[$key] = $item; return $approval; });
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->with('BidarSmsApproval', 'approval-1')->willReturn($approval);
        $entityManager->expects($this->once())->method('saveEntity')->with($approval);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarSmsApproval', 'edit')->willReturn(true);
        $acl->method('checkEntityEdit')->with($approval)->willReturn(true);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $user->method('getId')->willReturn('manager-1');
        $service = $this->createMock(SmsCampaignService::class);
        $service->expects($this->once())->method('sendCampaign')->with([['phoneNumber' => '09120000000']], 'سلام')->willReturn(['sent' => 1, 'failed' => 0]);
        $request = $this->request(['decision' => 'approve']);
        $request->method('getRouteParam')->with('id')->willReturn('approval-1');

        $payload = json_decode((string) (new PostSmsApprovalReview($entityManager, $acl, $user, $service))->process($request)->getBody(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame('approved', $payload['status']);
        $this->assertSame(1, $values['sentCount']);
        $this->assertSame('manager-1', $values['reviewedById']);
    }

    public function testCannotReviewApprovalWithoutEditPermission(): void
    {
        $approval = $this->createMock(Entity::class);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getEntityById')->willReturn($approval);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityEdit')->willReturn(false);
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $request = $this->request(['decision' => 'approve']);
        $request->method('getRouteParam')->willReturn('approval-1');
        $this->expectException(Forbidden::class);
        (new PostSmsApprovalReview($entityManager, $acl, $user, $this->createMock(SmsCampaignService::class)))->process($request);
    }

    /** @param array<string, mixed> $body */
    private function request(array $body): Request
    {
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) $body);
        return $request;
    }
}
