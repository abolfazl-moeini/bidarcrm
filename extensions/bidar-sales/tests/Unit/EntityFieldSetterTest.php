<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\Entity;
use PHPUnit\Framework\TestCase;

final class EntityFieldSetterTest extends TestCase
{
    public function testWritesEachFieldUsingTheOrmAttributeValueSignature(): void
    {
        $entity = $this->createMock(Entity::class);
        $entity->expects(self::exactly(2))->method('set')->willReturnCallback(static function (string $attribute, mixed $value) use (&$values, $entity): Entity {
            $values[$attribute] = $value;
            return $entity;
        });
        EntityFieldSetter::set($entity, ['name' => 'فاکتور', 'total' => 500]);
        self::assertSame(['name' => 'فاکتور', 'total' => 500], $values);
    }
}
