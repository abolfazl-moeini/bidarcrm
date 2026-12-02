<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\NotFound;
use Espo\Modules\BidarSales\Api\PostUserInvitationActivation;
use Espo\Modules\BidarSales\Services\UserInvitationService;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class PostUserInvitationActivationTest extends TestCase
{
    public function testWrongCodeIncrementsAttemptCounterAndDoesNotActivateUser(): void
    {
        $invitation = $this->createMock(Entity::class);
        $invitation->method('get')->willReturnMap([
            ['usedAt', null], ['failedAttempts', 2], ['expiresAt', date('Y-m-d H:i:s', time() + 600)], ['codeHash', hash('sha256', '123456')],
        ]);
        $invitation->expects(self::once())->method('set')->with('failedAttempts', 3);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->with('BidarUserInvitation', 'invite-1')->willReturn($invitation);
        $manager->expects(self::once())->method('saveEntity')->with($invitation);
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->with('id')->willReturn('invite-1');
        $request->method('getParsedBody')->willReturn((object) ['code' => '000000', 'password' => 'a-long-password']);

        $this->expectException(BadRequest::class);
        (new PostUserInvitationActivation($manager, new UserInvitationService()))->process($request);
    }

    public function testInvitationLocksAfterFiveWrongAttempts(): void
    {
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::never())->method('saveEntity');
        $manager->method('getEntityById')->willReturn($this->createMock(Entity::class));
        $invitation = $manager->getEntityById('BidarUserInvitation', 'invite-1');
        $invitation->method('get')->willReturnMap([['usedAt', null], ['failedAttempts', 5]]);
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->willReturn('invite-1');

        $this->expectException(NotFound::class);
        (new PostUserInvitationActivation($manager))->process($request);
    }
}
