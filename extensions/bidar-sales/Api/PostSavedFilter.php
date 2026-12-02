<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\SavedFilterService;
use Espo\ORM\EntityManager;

final class PostSavedFilter implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?SavedFilterService $service = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarSavedFilter', 'create')) throw new Forbidden('Access denied to create saved filters.');
        $data = (array) $request->getParsedBody();
        $name = trim((string) ($data['name'] ?? ''));
        $entityType = (string) ($data['entityType'] ?? '');
        $logic = (string) ($data['logicalOperator'] ?? 'AND');
        $share = (string) ($data['shareLevel'] ?? 'private');
        if ($name === '' || mb_strlen($name) > 120 || !in_array($share, ['private', 'public'], true)) throw new BadRequest('Saved filter name or sharing setting is invalid.');
        try { $where = ($this->service ?? new SavedFilterService())->buildWhere($entityType, $logic, $this->rules($data['rules'] ?? [])); }
        catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        $entity = $this->entityManager->getNewEntity('BidarSavedFilter');
        if (!$this->acl->checkEntityCreate($entity)) throw new Forbidden('Access denied to save this filter.');
        $entity->set('name', $name);
        $entity->set('entityType', $entityType);
        $entity->set('logicalOperator', $logic);
        $entity->set('rules', $this->rules($data['rules'] ?? []));
        $entity->set('columns', $this->columns($entityType, $data['columns'] ?? []));
        $entity->set('shareLevel', $share);
        $entity->set('ownerId', $this->user->getId());
        $this->entityManager->saveEntity($entity);
        return ResponseComposer::json(['id' => $entity->getId(), 'name' => $name, 'where' => $where])->setStatus(201);
    }

    /** @return list<array<string, mixed>> */
    private function rules(mixed $value): array
    {
        if (!is_array($value)) throw new \DomainException('Saved filter rules must be a list.');
        $result = [];
        foreach ($value as $rule) {
            if (is_object($rule)) $rule = get_object_vars($rule);
            if (!is_array($rule)) throw new \DomainException('Saved filter rule is invalid.');
            $result[] = $rule;
        }
        return $result;
    }

    /** @return list<string> */
    private function columns(string $entityType, mixed $value): array
    {
        $allowed = match ($entityType) {
            'Contact' => ['name', 'phoneNumber', 'emailAddress', 'accountName', 'createdAt'],
            'Account' => ['name', 'phoneNumber', 'website', 'industry', 'createdAt'],
            'Opportunity' => ['name', 'amount', 'stage', 'closeDate', 'currencyCode', 'createdAt'],
            default => [],
        };
        if (!is_array($value)) return [];
        $columns = array_values(array_unique(array_filter(array_map('strval', $value))));
        if (array_diff($columns, $allowed) !== []) throw new BadRequest('Saved filter columns contain an unsupported field.');
        return $columns;
    }
}
