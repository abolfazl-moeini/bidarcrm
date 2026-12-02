<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use Espo\Core\Acl;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;

/** Collect ACL-visible activity and note summaries for a contact export row. */
final class ContactRelatedExportService
{
    public function __construct(private EntityManager $entityManager, private Acl $acl) {}

    /** @return array{activities: string, notes: string} */
    public function collect(Entity $contact): array
    {
        $activities = [];
        foreach ([['contactId' => $contact->getId()], ['parentId' => $contact->getId(), 'parentType' => 'Contact']] as $where) {
            foreach ($this->entityManager->getRDBRepository('Task')->where($where)->find() as $activity) {
                if (!$this->acl->checkEntityRead($activity)) continue;
                $name = trim((string) ($activity->get('name') ?? ''));
                if ($name !== '') $activities[$activity->getId()] = $name;
            }
        }

        $notes = [];
        foreach ([['parentId' => $contact->getId(), 'parentType' => 'Contact'], ['relatedId' => $contact->getId(), 'relatedType' => 'Contact']] as $where) {
            foreach ($this->entityManager->getRDBRepository('Note')->where($where)->find() as $note) {
                if (!$this->acl->checkEntityRead($note)) continue;
                $text = trim((string) ($note->get('post') ?? $note->get('name') ?? ''));
                if ($text !== '') $notes[$note->getId()] = preg_replace('/\s+/u', ' ', $text) ?? $text;
            }
        }

        return ['activities' => implode(' | ', array_values($activities)), 'notes' => implode(' | ', array_values($notes))];
    }
}
