<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostCurrency;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class PostCurrencyTest extends TestCase
{
    public function testRejectsInvalidCurrencyBeforePersisting(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarCurrency', 'create')->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects($this->never())->method('getNewEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['name' => 'bad', 'code' => 'US', 'exchangeRate' => 1, 'precision' => 2]);

        $this->expectException(BadRequest::class);
        (new PostCurrency($manager, $acl, $user))->process($request);
    }
}
