<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostMergeContacts;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class PostMergeContactsTest extends TestCase
{
    public function testRequiresAuthenticatedUser(): void
    {
        $action = new PostMergeContacts();
        $this->expectException(Forbidden::class);
        $action->process($this->request([]));
    }

    public function testRejectsMalformedMergePayload(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $action = new PostMergeContacts($this->createMock(EntityManager::class), $acl, $user);
        $this->expectException(BadRequest::class);
        $action->process($this->request(['primaryId' => 'one', 'duplicateIds' => 'two']));
    }

    private function request(array $body): Request
    {
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) $body);
        return $request;
    }
}
