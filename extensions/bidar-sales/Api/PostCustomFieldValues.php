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
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\CustomFieldValueValidator;
use Espo\ORM\EntityManager;

final class PostCustomFieldValues implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?CustomFieldValueValidator $validator = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user) throw new Forbidden('Authenticated profile access is required.');
        $type = (string) $request->getRouteParam('entityType');
        $recordId = (string) $request->getRouteParam('recordId');
        if (!in_array($type, ['Contact', 'Account', 'Opportunity', 'BidarCareCard', 'BidarProduct'], true)) throw new BadRequest('Unsupported custom field entity.');
        $record = $this->entityManager->getEntityById($type, $recordId);
        if (!$record) throw new NotFound('Profile not found.');
        if (!$this->acl->checkEntityEdit($record)) throw new Forbidden('Access denied to edit this profile.');
        $data = (array) $request->getParsedBody();
        $input = (array) ($data['values'] ?? []);
        $definitions = $this->entityManager->getRDBRepository('BidarCustomField')->where(['entityType' => $type, 'isActive' => true, 'showInSidebar' => true])->find();
        $allowed = [];
        foreach ($definitions as $definition) $allowed[(string) $definition->get('fieldKey')] = $definition;
        foreach ($input as $key => $_) if (!isset($allowed[(string) $key])) throw new BadRequest('Unknown or inactive custom field.');
        foreach ($definitions as $definition) {
            $key = (string) $definition->get('fieldKey');
            if (!array_key_exists($key, $input) && !$definition->get('required')) continue;
            $serialized = $input[$key] ?? '';
            $definitionData = ['fieldType' => $definition->get('fieldType'), 'required' => (bool) $definition->get('required'), 'options' => $definition->get('options') ?: []];
            $error = ($this->validator ?? new CustomFieldValueValidator())->validate($definitionData, $serialized);
            if ($error) throw new BadRequest($error);
        }
        $this->entityManager->getTransactionManager()->run(function () use ($input, $record): void {
            $valueMap = [];
            foreach (($record->get('bidarCustomFieldValues') ?: []) as $entry) {
                // Espo may hydrate jsonArray entries as objects; normalize before reading.
                $stored = is_object($entry) ? (array) $entry : $entry;
                if (is_array($stored) && isset($stored['fieldKey'])) $valueMap[(string) $stored['fieldKey']] = $stored['value'] ?? '';
            }
            foreach ($input as $key => $value) {
                $valueMap[(string) $key] = is_bool($value) ? ($value ? 'true' : 'false') : (string) $value;
            }
            $entries = [];
            foreach ($valueMap as $fieldKey => $value) $entries[] = ['fieldKey' => $fieldKey, 'value' => $value];
            $record->set('bidarCustomFieldValues', $entries);
            $this->entityManager->saveEntity($record);
        });
        return ResponseComposer::json(['success' => true]);
    }
}
