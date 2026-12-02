<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use Espo\ORM\Entity;

final class EntityFieldSetter
{
    /** @param array<string, mixed> $values */
    public static function set(Entity $entity, array $values): void
    {
        foreach ($values as $attribute => $value) $entity->set($attribute, $value);
    }
}
