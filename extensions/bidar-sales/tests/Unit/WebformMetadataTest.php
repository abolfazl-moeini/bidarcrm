<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use PHPUnit\Framework\TestCase;

final class WebformMetadataTest extends TestCase
{
    public function testWebformIncludesRoundRobinStateAndOnlyExplicitPublicRoutes(): void
    {
        $root = dirname(__DIR__, 2);
        $definition = json_decode((string) file_get_contents($root . '/Resources/metadata/entityDefs/BidarWebform.json'), true);
        $routes = json_decode((string) file_get_contents($root . '/Resources/routes.json'), true);

        $this->assertArrayHasKey('lastAssignedUserId', $definition['fields']);
        $this->assertArrayHasKey('assigneeIds', $definition['fields']);
        $this->assertFileExists($root . '/Controllers/BidarWebform.php');
        $public = array_values(array_filter($routes, static fn (array $route): bool => str_starts_with((string) ($route['route'] ?? ''), '/BidarWebformPublic/')));
        $this->assertCount(2, $public);
        $this->assertSame([true, true], array_column($public, 'noAuth'));
    }
}
