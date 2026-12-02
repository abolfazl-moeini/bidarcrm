<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

final class GetSmsApprovals implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarSmsApproval', 'read')) throw new Forbidden('SMS approval queue access is restricted.');
        $list = [];
        $query = $this->entityManager->getRDBRepository('BidarSmsApproval')->where(['status' => 'pending'])->limit(0, 100);
        foreach ($query->find() as $approval) {
            if (!$this->acl->checkEntityRead($approval)) continue;
            $list[] = ['id' => $approval->getId(), 'name' => $approval->get('name'), 'message' => $approval->get('message'), 'recipientCount' => (int) $approval->get('recipientCount'), 'createdAt' => $approval->get('createdAt')];
        }
        return ResponseComposer::json(['list' => $list, 'total' => count($list)]);
    }
}
