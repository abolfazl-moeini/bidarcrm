<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Conflict;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostLeadUndoConvert;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class PostLeadUndoConvertTest extends TestCase
{
    public function testRequiresAuthenticatedUser(): void
    {
        $action = new PostLeadUndoConvert();
        $this->expectException(Forbidden::class);
        $action->process($this->request([]));
    }

    public function testRejectsMissingLeadId(): void
    {
        $action = new PostLeadUndoConvert(
            $this->entityManager(),
            $this->createMock(Acl::class),
            $this->user(),
        );
        $this->expectException(BadRequest::class);
        $action->process($this->request([]));
    }

    public function testReturnsNotFoundForUnknownLead(): void
    {
        $em = $this->entityManager();
        $em->method('getEntityById')->willReturn(null);
        $action = new PostLeadUndoConvert($em, $this->createMock(Acl::class), $this->user());
        $this->expectException(NotFound::class);
        $action->process($this->request(['id' => 'missing']));
    }

    public function testDeniesUndoWhenUserCannotEditLead(): void
    {
        $lead = $this->createMock(Entity::class);
        $em = $this->entityManager();
        $em->method('getEntityById')->willReturn($lead);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityEdit')->with($lead)->willReturn(false);

        $action = new PostLeadUndoConvert($em, $acl, $this->user());
        $this->expectException(Forbidden::class);
        $action->process($this->request(['id' => 'lead-1']));
    }

    public function testReturnsConflictWhenUndoWindowExpired(): void
    {
        $lead = $this->createMock(Entity::class);
        $lead->method('get')->willReturnMap([
            ['createdOpportunityId', null],
            ['createdContactId', null],
            ['createdAccountId', null],
            ['status', 'Converted'],
            ['modifiedAt', '2020-01-01 00:00:00'],
        ]);
        $em = $this->entityManager();
        $em->method('getEntityById')->willReturn($lead);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityEdit')->willReturn(true);

        $action = new PostLeadUndoConvert($em, $acl, $this->user());
        $this->expectException(Conflict::class);
        $action->process($this->request(['id' => 'lead-1']));
    }

    private function request(array $body): Request
    {
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) $body);
        return $request;
    }

    private function user(): User
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        return $user;
    }

    private function entityManager(): EntityManager
    {
        return $this->createMock(EntityManager::class);
    }
}
