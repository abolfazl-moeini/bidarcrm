<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use Espo\Core\Acl;
use Espo\Core\Exceptions\Forbidden;
use Espo\ORM\EntityManager;

/** Merge duplicate contacts without leaving their CRM relationships behind. */
final class ContactMergeService
{
    public function __construct(
        private EntityManager $entityManager,
        private Acl $acl,
    ) {}

    /**
     * @param list<string> $duplicateIds
     * @return array{primaryId: string, mergedIds: list<string>, moved: array<string, int>}
     */
    public function merge(string $primaryId, array $duplicateIds): array
    {
        $primaryId = trim($primaryId);
        $duplicateIds = array_values(array_filter(array_map(
            static fn (mixed $id): string => is_string($id) ? trim($id) : '',
            $duplicateIds,
        ), static fn (string $id): bool => $id !== ''));
        if (count(array_unique($duplicateIds)) !== count($duplicateIds)) {
            throw new \DomainException('A duplicate contact was selected more than once.');
        }
        if ($primaryId === '' || count($duplicateIds) < 1 || count($duplicateIds) > 10 || in_array($primaryId, $duplicateIds, true)) {
            throw new \DomainException('Select one surviving contact and between one and ten different duplicate contacts.');
        }
        foreach ($duplicateIds as $id) {
            if (!preg_match('/^[A-Za-z0-9_-]{1,100}$/', $id)) throw new \DomainException('Invalid contact identifier.');
        }
        if (!preg_match('/^[A-Za-z0-9_-]{1,100}$/', $primaryId)) throw new \DomainException('Invalid contact identifier.');

        $primary = $this->entityManager->getEntityById('Contact', $primaryId);
        if ($primary === null) throw new \DomainException('The surviving contact does not exist.');
        if (!$this->acl->checkEntityEdit($primary)) throw new Forbidden('Access denied to merge contacts.');

        $duplicates = [];
        foreach ($duplicateIds as $id) {
            $duplicate = $this->entityManager->getEntityById('Contact', $id);
            if ($duplicate === null) throw new \DomainException('A duplicate contact no longer exists.');
            if (!$this->acl->checkEntityEdit($duplicate)) throw new Forbidden('Access denied to merge contacts.');
            if (!$this->acl->checkEntityDelete($duplicate)) throw new Forbidden('Access denied to remove a duplicate contact.');
            $duplicates[] = $duplicate;
        }

        $moved = ['opportunities' => 0, 'activities' => 0, 'notes' => 0];
        $this->entityManager->getTransactionManager()->run(function () use ($primary, $duplicates, &$moved): void {
            foreach ($duplicates as $duplicate) {
                $movedActivityIds = [];
                $movedTaskIds = [];
                $movedNoteIds = [];
                foreach (['opportunities', 'opportunitiesPrimary', 'meetings', 'calls'] as $relationName) {
                    if (!$duplicate->hasRelation($relationName)) continue;
                    $sourceRelation = $this->entityManager->getRelation($duplicate, $relationName);
                    $targetRelation = $this->entityManager->getRelation($primary, $relationName);
                    foreach ($sourceRelation->find() as $related) {
                        if (!$this->acl->checkEntityEdit($related)) throw new Forbidden('Access denied to transfer a related record.');
                        $targetRelation->relate($related);
                        $sourceRelation->unrelate($related);
                        if (str_starts_with($relationName, 'opportunities')) $moved['opportunities']++;
                        elseif (in_array($relationName, ['meetings', 'calls'], true)) $movedActivityIds[$related->getId()] = true;
                    }
                }

                foreach ([
                    ['contactId' => $duplicate->getId()],
                    ['parentId' => $duplicate->getId(), 'parentType' => 'Contact'],
                ] as $taskWhere) {
                    $tasks = $this->entityManager->getRDBRepository('Task')->where($taskWhere)->find();
                    foreach ($tasks as $task) {
                        if (isset($movedTaskIds[$task->getId()])) continue;
                        if (!$this->acl->checkEntityEdit($task)) throw new Forbidden('Access denied to transfer a related activity.');
                        if ($task->get('contactId') === $duplicate->getId()) $task->set('contactId', $primary->getId());
                        if ($task->get('parentId') === $duplicate->getId() && $task->get('parentType') === 'Contact') {
                            $task->set('parentId', $primary->getId());
                        }
                        $this->entityManager->saveEntity($task);
                        $movedTaskIds[$task->getId()] = true;
                    }
                }
                $movedActivityIds += $movedTaskIds;
                $moved['activities'] += count($movedActivityIds);

                $noteCollection = $this->entityManager->getRDBRepository('Note')
                    ->where(['parentId' => $duplicate->getId(), 'parentType' => 'Contact'])
                    ->find();
                foreach ($noteCollection as $note) {
                    if (!$this->acl->checkEntityEdit($note)) throw new Forbidden('Access denied to transfer a related note.');
                    $note->set('parentId', $primary->getId());
                    $this->entityManager->saveEntity($note);
                    $movedNoteIds[$note->getId()] = true;
                }

                $relatedNotes = $this->entityManager->getRDBRepository('Note')
                    ->where(['relatedId' => $duplicate->getId(), 'relatedType' => 'Contact'])
                    ->find();
                foreach ($relatedNotes as $note) {
                    if (!$this->acl->checkEntityEdit($note)) throw new Forbidden('Access denied to transfer a related note.');
                    $note->set('relatedId', $primary->getId());
                    $this->entityManager->saveEntity($note);
                    $movedNoteIds[$note->getId()] = true;
                }

                $moved['notes'] += count($movedNoteIds);
                $this->entityManager->removeEntity($duplicate);
            }
        });

        return ['primaryId' => $primaryId, 'mergedIds' => $duplicateIds, 'moved' => $moved];
    }
}
