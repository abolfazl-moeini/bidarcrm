<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

/**
 * Returns the authenticated user's own roles and their permission payload.
 *
 * EspoCRM core disables ACL for the Role entity, so a regular user cannot read
 * /Role/{id} or the User->roles link list. The front-office needs the role
 * definition to hide actions the user is not allowed to perform. This endpoint
 * only exposes the current user's own roles and is therefore safe for regular
 * users.
 */
class GetCurrentUserRoles implements Action
{
    public function __construct(
        private ?User $user = null,
        private ?EntityManager $entityManager = null,
    ) {
    }

    public function process(Request $request): Response
    {
        if (!$this->user || !$this->entityManager) {
            throw new Forbidden('Authentication is required.');
        }

        $roleIds = $this->user->getLinkMultipleIdList('roles');
        if ($roleIds === []) {
            return ResponseComposer::json(['list' => []]);
        }

        $roles = $this->entityManager
            ->getRDBRepository('Role')
            ->where(['id' => $roleIds, 'deleted' => false])
            ->find();

        $list = [];
        foreach ($roles as $role) {
            $list[] = [
                'id' => $role->getId(),
                'name' => $role->get('name'),
                'exportPermission' => $role->get('exportPermission'),
                'massUpdatePermission' => $role->get('massUpdatePermission'),
                'data' => $role->get('data'),
                'fieldData' => $role->get('fieldData'),
            ];
        }

        return ResponseComposer::json(['list' => $list]);
    }
}
