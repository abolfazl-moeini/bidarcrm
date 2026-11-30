<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Hook\Hook\AfterSave;
use PHPUnit\Framework\TestCase;

/**
 * §1 — the activity hook must be registered under Espo-discoverable entity
 * scopes (Hooks/{Note,Call,Meeting,Task}/...), because Espo only fires hooks
 * found in an entity-type directory. Hooks/Common/ is never invoked.
 */
class ActivityHookScopesTest extends TestCase
{
    /** @return array{0: string} */
    public static function hookScopeProvider(): array
    {
        return [['Note'], ['Call'], ['Meeting'], ['Task']];
    }

    /**
     * @dataProvider hookScopeProvider
     */
    public function testActivityHookIsRegisteredForEntityScope(string $entityType): void
    {
        $file = dirname(__DIR__, 2) . "/Hooks/{$entityType}/UpdateOpportunityActivity.php";
        $this->assertFileExists($file, "Activity hook must exist under Hooks/{$entityType}/ for Espo discovery");

        $class = "Espo\\Modules\\BidarSales\\Hooks\\{$entityType}\\UpdateOpportunityActivity";
        $this->assertTrue(class_exists($class), "Hook class {$class} must be autoloadable");
        $this->assertInstanceOf(AfterSave::class, new $class());
    }
}
