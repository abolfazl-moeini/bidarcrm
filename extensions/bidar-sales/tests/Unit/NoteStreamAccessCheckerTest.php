<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Team comments on notes (parentType=Note) 500 without a stream checker for
 * the Note scope (§24). BidarSales overrides the Note access checker with a
 * stream-aware subclass (stream visibility follows read visibility).
 */
class NoteStreamAccessCheckerTest extends TestCase
{
    private string $resourcesDir;

    protected function setUp(): void
    {
        $this->resourcesDir = dirname(__DIR__, 2) . '/Resources';
    }

    public function testNoteAclDefsOverrideStreamAwareChecker(): void
    {
        $path = $this->resourcesDir . '/metadata/aclDefs/Note.json';
        $this->assertFileExists($path);
        $defs = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(
            'Espo\\Modules\\BidarSales\\Classes\\Acl\\Note\\AccessChecker',
            $defs['accessCheckerClassName'] ?? null
        );
    }

    public function testCheckerExtendsCoreNoteCheckerWithStreamSupport(): void
    {
        $class = 'Espo\\Modules\\BidarSales\\Classes\\Acl\\Note\\AccessChecker';
        $this->assertTrue(class_exists($class), 'Checker class must be autoloadable.');
        $this->assertTrue(is_subclass_of($class, 'Espo\\Classes\\Acl\\Note\\AccessChecker'));
        $this->assertTrue(is_subclass_of($class, 'Espo\\Core\\Acl\\AccessEntityStreamChecker'));
        $this->assertTrue((new \ReflectionClass($class))->hasMethod('checkEntityStream'));
    }
}
