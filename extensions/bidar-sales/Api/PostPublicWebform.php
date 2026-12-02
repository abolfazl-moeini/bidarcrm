<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\RoundRobinAssigner;
use Espo\ORM\EntityManager;

final class PostPublicWebform implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?RoundRobinAssigner $assigner = null) {}

    public function process(Request $request): Response
    {
        $lookup = new GetPublicWebform($this->entityManager);
        $form = $lookup->findActive((string) $request->getRouteParam('token'));
        $body = (array) $request->getParsedBody();
        $data = $body['data'] ?? $body;
        if (is_object($data)) $data = get_object_vars($data);
        if (!is_array($data)) throw new BadRequest('Web form data is invalid.');
        $allowed = [];
        foreach ((array) $form->get('fieldDefinitions') as $field) {
            if (is_object($field)) $field = get_object_vars($field);
            if (is_array($field) && in_array(($field['key'] ?? null), ['name', 'phoneNumber', 'emailAddress', 'accountName', 'description'], true)) $allowed[(string) $field['key']] = true;
        }
        $unknown = array_diff(array_keys($data), array_keys($allowed));
        if ($unknown !== []) throw new BadRequest('The submission contains unsupported fields.');
        foreach ((array) $form->get('requiredFields') as $required) {
            if (is_string($required) && (!isset($allowed[$required]) || trim((string) ($data[$required] ?? '')) === '')) throw new BadRequest('Required form fields are missing.');
        }
        $clean = [];
        foreach ($data as $key => $value) {
            if (!is_string($value)) continue;
            $clean[$key] = mb_substr(trim($value), 0, $key === 'description' ? 2000 : 255);
        }
        $assigneeIds = array_values(array_filter(array_map('strval', (array) $form->get('assigneeIds'))));
        $newEntityId = null;
        $this->entityManager?->getTransactionManager()->run(function () use ($form, $clean, $assigneeIds, &$newEntityId): void {
            if (!$this->entityManager) throw new BadRequest('Web form is unavailable.');
            $assignedUserId = null;
            if ($assigneeIds !== []) {
                $lastId = $form->get('lastAssignedUserId');
                $assignedUserId = ($this->assigner ?? new RoundRobinAssigner())->next($assigneeIds, is_string($lastId) ? $lastId : null);
                if (!$assignedUserId || !$this->entityManager->getEntityById('User', $assignedUserId)) throw new BadRequest('A configured web form assignee is invalid.');
                $form->set('lastAssignedUserId', $assignedUserId);
            }
            $output = (string) $form->get('outputEntity');
            $pipelineStage = null;
            if ($output === 'Opportunity') {
                $stageId = trim((string) ($form->get('pipelineStageId') ?? ''));
                $pipelineStage = $stageId === '' ? null : $this->entityManager->getEntityById('PipelineStage', $stageId);
                if (!$pipelineStage || $pipelineStage->get('pipelineId') !== $form->get('pipelineId')) throw new BadRequest('The configured deal stage is no longer available.');
            }
            $entity = $this->entityManager->getNewEntity($output);
            $title = trim((string) ($form->get('titlePrefix') ?? '') . ' ' . (string) ($clean['name'] ?? $clean['lastName'] ?? 'درخواست وب‌فرم'));
            $fields = match ($output) {
                'Opportunity' => ['name' => mb_substr($title, 0, 255), 'amount' => 0, 'stage' => $pipelineStage->get('mappedStatus') ?: 'Prospecting', 'pipelineId' => $form->get('pipelineId'), 'pipelineStageId' => $form->get('pipelineStageId'), 'bidarLeadSourceId' => $form->get('leadSourceId'), 'assignedUserId' => $assignedUserId, 'description' => $clean['description'] ?? null],
                'BidarCareCard' => ['name' => mb_substr($title, 0, 255), 'cardType' => 'Activity', 'status' => 'New', 'priority' => 'Normal', 'assignedUserId' => $assignedUserId, 'contactId' => null, 'description' => $clean['description'] ?? null],
                'Contact' => ['firstName' => '', 'lastName' => mb_substr((string) ($clean['name'] ?? ''), 0, 100), 'phoneNumber' => $clean['phoneNumber'] ?? null, 'emailAddress' => $clean['emailAddress'] ?? null, 'accountName' => $clean['accountName'] ?? null, 'description' => $clean['description'] ?? null, 'assignedUserId' => $assignedUserId],
                default => ['firstName' => '', 'lastName' => mb_substr((string) ($clean['name'] ?? ''), 0, 100), 'phoneNumber' => $clean['phoneNumber'] ?? null, 'emailAddress' => $clean['emailAddress'] ?? null, 'accountName' => $clean['accountName'] ?? null, 'description' => $clean['description'] ?? null, 'status' => 'New', 'source' => 'Web Site', 'assignedUserId' => $assignedUserId],
            };
            $entity->set(array_filter($fields, static fn (mixed $value): bool => $value !== null));
            $this->entityManager->saveEntity($entity);
            $form->set('submissionCount', (int) $form->get('submissionCount') + 1);
            $this->entityManager->saveEntity($form);
            $newEntityId = $entity->getId();
        });
        return ResponseComposer::json(['id' => $newEntityId, 'message' => $form->get('thankYouMessage') ?: 'درخواست شما ثبت شد.'])->setStatus(201);
    }
}
