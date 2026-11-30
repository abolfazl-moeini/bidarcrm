<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Classes\Acl\Note;

use Espo\Classes\Acl\Note\AccessChecker as BaseNoteAccessChecker;
use Espo\Core\Acl\AccessEntityStreamChecker;
use Espo\Core\Acl\ScopeData;
use Espo\Entities\User;
use Espo\ORM\Entity;

/**
 * Stream-aware Note access checker (§24).
 *
 * Core's Note checker implements CRED only, so any stream check on a Note
 * (e.g. posting a team comment with parentType=Note, which verifies stream
 * access on the parent note) throws NotImplemented and the API 500s.
 * A note has no separate stream membership: stream visibility follows read
 * visibility, so checkEntityStream delegates to the read path (which is
 * parent-chain aware and admin short-circuits).
 */
class AccessChecker extends BaseNoteAccessChecker implements AccessEntityStreamChecker
{
    /**
     * @param \Espo\Entities\Note $entity
     */
    public function checkEntityStream(User $user, Entity $entity, ScopeData $data): bool
    {
        return $this->checkEntityRead($user, $entity, $data);
    }
}
