<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use DateTimeImmutable;
use DateTimeZone;
use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Conflict;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\LeadUndoConvertService;
use Espo\ORM\EntityManager;

final class PostLeadUndoConvert implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Acl $acl = null,
        private ?User $user = null,
        private ?LeadUndoConvertService $service = null,
    ) {}

    public function process(Request $request): Response
    {
        if ($this->entityManager === null || $this->acl === null || $this->user === null || $this->user->isSystem()) {
            throw new Forbidden('Authentication is required.');
        }
        $data = $request->getParsedBody();
        if ($data instanceof \stdClass) $data = get_object_vars($data);
        if (!is_array($data)) throw new BadRequest('Undo request must be an object.');
        $leadId = $data['id'] ?? null;
        if (!is_string($leadId) || $leadId === '') throw new BadRequest('Lead ID is required.');

        $lead = $this->entityManager->getEntityById('Lead', $leadId);
        if ($lead === null) throw new NotFound('Lead not found.');
        if (!$this->acl->checkEntityEdit($lead)) throw new Forbidden('Access denied to this lead.');

        $service = $this->service ?? new LeadUndoConvertService();
        $now = time();

        $createdIds = [
            'opportunity' => (string) ($lead->get('createdOpportunityId') ?? ''),
            'contact' => (string) ($lead->get('createdContactId') ?? ''),
            'account' => (string) ($lead->get('createdAccountId') ?? ''),
        ];
        $types = ['opportunity' => 'Opportunity', 'contact' => 'Contact', 'account' => 'Account'];
        $entities = [];
        $created = [];
        foreach ($types as $kind => $entityType) {
            if ($createdIds[$kind] === '') {
                $created[$kind] = null;
                continue;
            }
            $entity = $this->entityManager->getEntityById($entityType, $createdIds[$kind]);
            if ($entity === null) {
                $created[$kind] = null;
                continue;
            }
            if (!$this->acl->checkEntityDelete($entity)) throw new Forbidden("Access denied to delete the converted {$kind}.");
            $entities[$kind] = $entity;
            $created[$kind] = [
                'id' => $entity->getId(),
                'createdAt' => self::toTimestamp($entity->get('createdAt')),
                'modifiedAt' => self::toTimestamp($entity->get('modifiedAt')),
                'modifiedById' => (string) ($entity->get('modifiedById') ?? ''),
                'createdById' => (string) ($entity->get('createdById') ?? ''),
                'stage' => (string) ($entity->get('stage') ?? ''),
            ];
        }

        $plan = $service->plan(
            ['status' => (string) ($lead->get('status') ?? ''), 'modifiedAt' => self::toTimestamp($lead->get('modifiedAt'))],
            $created,
            $now
        );
        if (!$plan['ok']) {
            $reason = (string) ($plan['reason'] ?? 'unknown');
            if ($reason === LeadUndoConvertService::REASON_NOT_CONVERTED) {
                throw new BadRequest('Only a converted lead can be undone.');
            }
            if ($reason === LeadUndoConvertService::REASON_WINDOW_EXPIRED) {
                throw new Conflict('The undo window has expired; converted records are kept.');
            }
            if ($reason === LeadUndoConvertService::REASON_DEAL_PROGRESSED) {
                throw new Conflict('The converted deal has already progressed and cannot be undone.');
            }
            throw new Conflict('Converted records changed after conversion and cannot be undone safely.');
        }

        $undone = ['opportunity' => false, 'contact' => false, 'account' => false];
        $this->entityManager->getTransactionManager()->run(function () use ($lead, $entities, $plan, &$undone): void {
            foreach (['opportunity', 'contact', 'account'] as $kind) {
                if (!empty($plan['delete'][$kind]) && isset($entities[$kind])) {
                    $this->entityManager->removeEntity($entities[$kind]);
                    $undone[$kind] = true;
                }
            }
            $lead->set('status', 'New');
            $lead->set('createdOpportunityId', null);
            $lead->set('createdContactId', null);
            $lead->set('createdAccountId', null);
            $this->entityManager->saveEntity($lead);
        });
        return ResponseComposer::json(['id' => $lead->getId(), 'status' => 'New', 'undone' => $undone]);
    }

    private static function toTimestamp(mixed $value): int
    {
        if ($value === null || $value === '') return 0;
        try {
            return (new DateTimeImmutable((string) $value, new DateTimeZone('UTC')))->getTimestamp();
        } catch (\Throwable) {
            return 0;
        }
    }
}
