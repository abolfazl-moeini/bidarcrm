<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Hooks\BidarSmsApproval;

use DateTimeImmutable;
use Espo\Core\Hook\Hook\BeforeSave;
use Espo\ORM\Entity;
use Espo\ORM\Repository\Option\SaveOptions;

class SetCreatedAt implements BeforeSave
{
    public function beforeSave(Entity $entity, SaveOptions $options): void
    {
        if (!$entity->get('createdAt')) {
            $entity->set('createdAt', (new DateTimeImmutable('now'))->format('Y-m-d H:i:s'));
        }
    }
}
