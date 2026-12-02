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
use Espo\Modules\BidarSales\Services\ImportRowValidator;
use Espo\ORM\EntityManager;

final class PostImport implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Acl $acl = null,
        private ?User $user = null,
        private ?ImportRowValidator $validator = null,
    ) {}

    public function process(Request $request): Response
    {
        if ($this->entityManager === null || $this->acl === null || $this->user === null || $this->user->isSystem()) {
            throw new Forbidden('Authentication is required.');
        }
        $body = (array) $request->getParsedBody();
        $strategy = (string) ($body['duplicateStrategy'] ?? 'duplicate');
        $rows = $body['rows'] ?? null;
        if (!is_array($rows) || $rows === [] || count($rows) > 5000) {
            throw new BadRequest('Import must contain between 1 and 5000 rows.');
        }
        if (!in_array($strategy, ['merge', 'duplicate'], true)) {
            throw new BadRequest('Duplicate strategy must be merge or duplicate.');
        }
        $entityTypes = $body['entityTypes'] ?? (isset($body['entityType']) ? [$body['entityType']] : []);
        if (!is_array($entityTypes) || $entityTypes === [] || count($entityTypes) > 7) throw new BadRequest('At least one supported import type is required.');
        $entityTypes = array_values(array_unique(array_map(static fn ($type): string => trim((string) $type), $entityTypes)));
        $entityOrder = ['Account', 'Contact', 'Opportunity', 'BidarCareCard', 'Task', 'Note', 'BidarProduct'];
        usort($entityTypes, static fn (string $left, string $right): int => array_search($left, $entityOrder, true) <=> array_search($right, $entityOrder, true));
        $validator = $this->validator ?? new ImportRowValidator();
        try { foreach ($entityTypes as $type) $validator->validate($type, []); }
        catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        $validRows = [];
        $errors = [];
        foreach ($rows as $index => $row) {
            try {
                // Espo's JSON body parser may preserve nested JSON objects as stdClass.
                // Normalize each row and entity payload before applying array validation.
                if (is_object($row)) $row = get_object_vars($row);
                if (!is_array($row)) throw new \DomainException('Import row must be an object.');
                if (count($entityTypes) > 1 && array_diff(array_keys($row), $entityTypes) !== []) {
                    throw new \DomainException('Row contains an entity that was not selected.');
                }
                $group = [];
                foreach ($entityTypes as $type) {
                    $data = count($entityTypes) === 1 && !isset($row[$type]) ? $row : ($row[$type] ?? null);
                    if ($data === null) continue;
                    if (is_object($data)) $data = get_object_vars($data);
                    if (!is_array($data)) throw new \DomainException("Data for {$type} must be an object.");
                    $group[$type] = $validator->validate($type, [$data])[0];
                }
                if ($group === []) throw new \DomainException('Row has no mapped entities.');
                $validRows[] = $group;
            } catch (\DomainException $exception) {
                $errors[] = ['row' => $index + 1, 'message' => $exception->getMessage()];
            }
        }
        foreach ($entityTypes as $type) {
            if (!$this->acl->checkScope($type, 'create')) throw new Forbidden("Access denied to import {$type}.");
        }

        $created = 0;
        $merged = 0;
        $ids = [];
        $logId = '';
        $counts = [];
        $this->entityManager->getTransactionManager()->run(function () use ($entityTypes, $strategy, $validRows, $rows, $errors, &$created, &$merged, &$ids, &$logId, &$counts): void {
            foreach ($validRows as $group) {
                $linkedIds = [];
                foreach ($entityTypes as $entityType) {
                    if (!isset($group[$entityType])) continue;
                    $row = $group[$entityType];
                    $this->applyRowRelations($entityType, $row, $linkedIds);
                    $record = $strategy === 'merge' ? $this->findDuplicate($entityType, $row) : null;
                    $wasMerged = $record !== null;
                    if ($wasMerged) {
                        if (!$this->acl->checkEntityEdit($record)) throw new Forbidden('Access denied to merge a matching record.');
                        foreach ($row as $field => $value) $record->set($field, $value);
                        $this->entityManager->saveEntity($record);
                        $merged++;
                    } else {
                        $record = $this->entityManager->getNewEntity($entityType);
                        if (!$this->acl->checkEntityCreate($record)) throw new Forbidden("Access denied to create {$entityType}.");
                        foreach ($row as $field => $value) $record->set($field, $value);
                        $this->entityManager->saveEntity($record);
                        $created++;
                    }
                    $id = (string) $record->getId();
                    $ids[] = $id;
                    $linkedIds[$entityType] = $id;
                    $counts[$entityType] ??= ['created' => 0, 'merged' => 0];
                    $counts[$entityType][$wasMerged ? 'merged' : 'created']++;
                }
            }
            $log = $this->entityManager->getNewEntity('BidarImportLog');
            if (!$this->acl->checkEntityCreate($log)) throw new Forbidden('Access denied to save the import history.');
            $logValues = [
                'name' => sprintf('%s import %s', count($entityTypes) > 1 ? 'Mixed' : $entityTypes[0], date('Y-m-d H:i')),
                'entityType' => count($entityTypes) > 1 ? 'Mixed' : $entityTypes[0],
                'duplicateStrategy' => $strategy,
                'status' => $errors === [] ? 'Completed' : (($created + $merged) > 0 ? 'Partial' : 'Failed'),
                'totalRows' => count($rows),
                'createdCount' => $created,
                'mergedCount' => $merged,
                'errorDetails' => $errors === [] ? null : json_encode($errors, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            ];
            foreach ($logValues as $field => $value) $log->set($field, $value);
            $this->entityManager->saveEntity($log);
            $logId = (string) $log->getId();
        });

        return ResponseComposer::json(['created' => $created, 'merged' => $merged, 'ids' => $ids, 'logId' => $logId, 'counts' => $counts, 'errors' => $errors])->setStatus(201);
    }

    /** @param array<string, mixed> $row @param array<string, string> $linkedIds */
    private function applyRowRelations(string $entityType, array &$row, array $linkedIds): void
    {
        if (isset($linkedIds['Account']) && $entityType === 'Contact') $row['accountId'] ??= $linkedIds['Account'];
        if (isset($linkedIds['Account']) && in_array($entityType, ['Opportunity', 'BidarCareCard'], true)) $row['accountId'] ??= $linkedIds['Account'];
        if (isset($linkedIds['Contact']) && in_array($entityType, ['Opportunity', 'BidarCareCard'], true)) $row['contactId'] ??= $linkedIds['Contact'];
        if (isset($linkedIds['Opportunity']) && $entityType === 'BidarCareCard') $row['opportunityId'] ??= $linkedIds['Opportunity'];
        if (in_array($entityType, ['Task', 'Note'], true)) {
            foreach (['Opportunity', 'Contact', 'Account'] as $parentType) {
                if (!isset($linkedIds[$parentType])) continue;
                $row['parentType'] ??= $parentType;
                $row['parentId'] ??= $linkedIds[$parentType];
                break;
            }
        }
    }

    /** @param array<string, mixed> $row */
    private function findDuplicate(string $entityType, array $row): ?\Espo\ORM\Entity
    {
        $keys = match ($entityType) {
            'Contact', 'Account' => ['emailAddress', 'phoneNumber'],
            'BidarProduct' => ['sku'],
            default => [],
        };
        $repository = $this->entityManager->getRDBRepository($entityType);
        foreach ($keys as $key) {
            $value = trim((string) ($row[$key] ?? ''));
            if ($value === '') continue;
            $record = $repository->where([$key => $value])->findOne();
            if ($record !== null) {
                if (!$this->acl->checkEntityRead($record)) throw new Forbidden('Access denied to a matching record.');
                return $record;
            }
        }
        return null;
    }

}
