<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostImportPreview;
use PHPUnit\Framework\TestCase;

final class PostImportPreviewTest extends TestCase
{
    public function testRequiresAuthenticatedUserBeforeReadingUploadedFiles(): void
    {
        $request = $this->createMock(Request::class);
        $request->expects(self::never())->method('toPsr7');
        $this->expectException(Forbidden::class);
        (new PostImportPreview())->process($request);
    }

    public function testRouteIsAuthenticated(): void
    {
        $routes = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Resources/routes.json'), true);
        $route = array_values(array_filter($routes, static fn (array $item): bool => ($item['route'] ?? '') === '/BidarImport/preview'))[0] ?? null;
        self::assertIsArray($route);
        self::assertSame('post', $route['method']);
        self::assertFalse($route['noAuth'] ?? false);
    }

    public function testDeniedImportPermissionDoesNotReadFile(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('Contact', 'create')->willReturn(false);
        $request = $this->createMock(Request::class);
        $request->expects(self::never())->method('toPsr7');
        $this->expectException(Forbidden::class);
        (new PostImportPreview($acl, $user))->process($request);
    }
}
