<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostWebform;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class PostWebformTest extends TestCase
{
    public function testRejectsUnsupportedPublicFieldsBeforePersistingForm(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarWebform', 'create')->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects($this->never())->method('getNewEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) [
            'name' => 'فرم عمومی', 'outputEntity' => 'Lead',
            'fieldDefinitions' => [(object) ['key' => 'password', 'label' => 'رمز عبور']],
        ]);

        $this->expectException(BadRequest::class);
        (new PostWebform($manager, $acl, $user))->process($request);
    }

    public function testRejectsNonHttpRedirectUrl(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarWebform', 'create')->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects($this->never())->method('getNewEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) [
            'name' => 'فرم عمومی', 'outputEntity' => 'Lead',
            'fieldDefinitions' => [(object) ['key' => 'name', 'label' => 'نام']],
            'redirectUrl' => 'javascript:alert(1)',
        ]);

        $this->expectException(BadRequest::class);
        (new PostWebform($manager, $acl, $user))->process($request);
    }
}
