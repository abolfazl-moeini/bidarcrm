<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Exceptions\Forbidden;
use Espo\Modules\BidarSales\Controllers\BidarUserApiKey;
use PHPUnit\Framework\TestCase;

class BidarUserApiKeyControllerTest extends TestCase
{
    private BidarUserApiKey $controller;

    private Request $request;

    private Response $response;

    protected function setUp(): void
    {
        $this->controller = (new \ReflectionClass(BidarUserApiKey::class))->newInstanceWithoutConstructor();
        $this->request = $this->createMock(Request::class);
        $this->response = $this->createMock(Response::class);
    }

    public function testGetActionListIsBlocked(): void
    {
        $this->expectException(Forbidden::class);
        $this->controller->getActionList($this->request, $this->response);
    }

    public function testGetActionReadIsBlocked(): void
    {
        $this->expectException(Forbidden::class);
        $this->controller->getActionRead($this->request, $this->response);
    }

    public function testPostActionCreateIsBlocked(): void
    {
        $this->expectException(Forbidden::class);
        $this->controller->postActionCreate($this->request, $this->response);
    }

    public function testPutActionUpdateIsBlocked(): void
    {
        $this->expectException(Forbidden::class);
        $this->controller->putActionUpdate($this->request, $this->response);
    }

    public function testPatchActionUpdateIsBlocked(): void
    {
        $this->expectException(Forbidden::class);
        $this->controller->patchActionUpdate($this->request, $this->response);
    }

    public function testDeleteActionDeleteIsBlocked(): void
    {
        $this->expectException(Forbidden::class);
        $this->controller->deleteActionDelete($this->request, $this->response);
    }

    public function testLinkAndFollowActionsAreBlocked(): void
    {
        $this->expectException(Forbidden::class);
        $this->controller->getActionListLinked($this->request);
    }
}
