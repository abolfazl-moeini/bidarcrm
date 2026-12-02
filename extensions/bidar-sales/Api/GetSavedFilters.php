<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\SavedFilterService;
use Espo\ORM\EntityManager;

final class GetSavedFilters implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?SavedFilterService $service = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarSavedFilter', 'read')) throw new Forbidden('Access denied to saved filters.');
        $entityType = trim((string) $request->getQueryParam('entityType'));
        $visibilityConditions = [['ownerId' => $this->user->getId()], ['shareLevel' => 'public']];
        $rows = [];
        foreach ($visibilityConditions as $condition) {
            foreach ($this->entityManager->getRDBRepository('BidarSavedFilter')->where($condition)->find() as $filter) {
                if ($entityType !== '' && $filter->get('entityType') !== $entityType) continue;
                if (!$this->acl->checkEntityRead($filter)) continue;
                try { $builtWhere = ($this->service ?? new SavedFilterService())->buildWhere((string) $filter->get('entityType'), (string) $filter->get('logicalOperator'), (array) $filter->get('rules')); }
                catch (\DomainException) { continue; }
                $rows[$filter->getId()] = ['id' => $filter->getId(), 'name' => $filter->get('name'), 'entityType' => $filter->get('entityType'), 'logicalOperator' => $filter->get('logicalOperator'), 'rules' => $filter->get('rules'), 'where' => $builtWhere, 'columns' => $filter->get('columns'), 'shareLevel' => $filter->get('shareLevel'), 'ownerId' => $filter->get('ownerId')];
            }
        }
        return ResponseComposer::json(['list' => array_values($rows), 'total' => count($rows)]);
    }
}
