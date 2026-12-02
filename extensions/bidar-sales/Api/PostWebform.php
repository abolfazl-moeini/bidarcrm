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
use Espo\ORM\EntityManager;

final class PostWebform implements Action
{
    private const FIELDS = ['name', 'phoneNumber', 'emailAddress', 'accountName', 'description'];
    private const OUTPUTS = ['Lead', 'Contact', 'Opportunity', 'BidarCareCard'];

    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarWebform', 'create')) throw new Forbidden('Access denied to manage web forms.');
        $data = (array) $request->getParsedBody();
        $name = trim((string) ($data['name'] ?? ''));
        $output = (string) ($data['outputEntity'] ?? 'Lead');
        $status = (string) ($data['status'] ?? 'Active');
        $fields = $this->normalizeFields($data['fieldDefinitions'] ?? []);
        $required = $this->stringList($data['requiredFields'] ?? []);
        $assignees = array_values(array_unique($this->stringList($data['assigneeIds'] ?? [])));
        $redirectUrl = trim((string) ($data['redirectUrl'] ?? ''));
        if ($name === '' || mb_strlen($name) > 120) throw new BadRequest('Web form name is required.');
        if (!in_array($output, self::OUTPUTS, true)) throw new BadRequest('Web form output type is invalid.');
        if (!in_array($status, ['Draft', 'Active', 'Archived'], true)) throw new BadRequest('Web form status is invalid.');
        if ($fields === [] || array_diff($required, array_column($fields, 'key')) !== []) throw new BadRequest('Web form fields and required fields are invalid.');
        if ($redirectUrl !== '' && (strlen($redirectUrl) > 255 || filter_var($redirectUrl, FILTER_VALIDATE_URL) === false || !in_array(strtolower((string) parse_url($redirectUrl, PHP_URL_SCHEME)), ['http', 'https'], true))) {
            throw new BadRequest('Web form redirect URL must be a valid HTTP(S) URL.');
        }
        if ($output === 'Opportunity') {
            $stageId = trim((string) ($data['pipelineStageId'] ?? ''));
            $stage = $stageId === '' ? null : $this->entityManager->getEntityById('PipelineStage', $stageId);
            if (!$stage || $stage->get('pipelineId') !== ($data['pipelineId'] ?? null)) throw new BadRequest('A valid stage in the target pipeline is required for deal web forms.');
        }
        foreach ($assignees as $assigneeId) {
            $assignee = $this->entityManager->getEntityById('User', $assigneeId);
            if (!$assignee || $assignee->get('isActive') === false) throw new BadRequest('Web form representatives must be active users.');
        }
        $entity = $this->entityManager->getNewEntity('BidarWebform');
        if (!$this->acl->checkEntityCreate($entity)) throw new Forbidden('Access denied to create a web form.');
        $token = bin2hex(random_bytes(32));
        $entity->set('name', $name);
        $entity->set('publicToken', $token);
        $entity->set('status', $status);
        $entity->set('outputEntity', $output);
        $entity->set('titlePrefix', mb_substr(trim((string) ($data['titlePrefix'] ?? '')), 0, 80));
        foreach (['pipelineId', 'pipelineStageId', 'leadSourceId', 'introText', 'thankYouMessage'] as $field) if (isset($data[$field])) $entity->set($field, $data[$field]);
        if ($redirectUrl !== '') $entity->set('redirectUrl', $redirectUrl);
        $entity->set('fieldDefinitions', $fields);
        $entity->set('requiredFields', $required);
        $entity->set('assigneeIds', $assignees);
        $entity->set('submissionCount', 0);
        $this->entityManager->saveEntity($entity);
        return ResponseComposer::json(['id' => $entity->getId(), 'name' => $name, 'publicToken' => $token, 'url' => '/app/webform/' . $token])->setStatus(201);
    }

    /** @return list<array{key: string, label: string}> */
    private function normalizeFields(mixed $fields): array
    {
        if (!is_array($fields)) return [];
        $result = [];
        foreach ($fields as $field) {
            if (is_object($field)) $field = get_object_vars($field);
            if (!is_array($field)) continue;
            $key = (string) ($field['key'] ?? '');
            if (!in_array($key, self::FIELDS, true)) throw new BadRequest('Web form contains an unsupported field.');
            $result[] = ['key' => $key, 'label' => mb_substr(trim((string) ($field['label'] ?? '')), 0, 100)];
        }
        return array_values(array_unique($result, SORT_REGULAR));
    }

    /** @return list<string> */
    private function stringList(mixed $value): array
    {
        if (!is_array($value)) return [];
        $result = [];
        foreach ($value as $item) {
            if (is_string($item) && trim($item) !== '') $result[] = trim($item);
            elseif (is_object($item) && isset($item->key)) $result[] = trim((string) $item->key);
        }
        return array_values(array_unique($result));
    }
}
