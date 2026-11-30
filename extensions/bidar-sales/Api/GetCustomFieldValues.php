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
use Espo\ORM\EntityManager;

final class GetCustomFieldValues implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user) throw new Forbidden('Authenticated profile access is required.');
        $type = (string) $request->getRouteParam('entityType');
        $recordId = (string) $request->getRouteParam('recordId');
        $this->assertType($type);
        $record = $this->entityManager->getEntityById($type, $recordId);
        if (!$record) throw new NotFound('Profile not found.');
        if (!$this->acl->checkEntityRead($record)) throw new Forbidden('Access denied to this profile.');
        $values = $record->get('bidarCustomFieldValues') ?: [];
        $valueMap = [];
        foreach ($values as $value) {
            // Espo may hydrate jsonArray entries as objects; normalize before reading.
            $entry = is_object($value) ? (array) $value : $value;
            if (is_array($entry) && isset($entry['fieldKey'])) $valueMap[(string) $entry['fieldKey']] = $entry['value'] ?? '';
        }
        $list = [];
        foreach ($valueMap as $fieldKey => $value) {
            $definition = $this->entityManager->getRDBRepository('BidarCustomField')->where(['entityType' => $type, 'fieldKey' => $fieldKey, 'isActive' => true])->findOne();
            if ($definition && $definition->get('showInSidebar')) $list[] = ['fieldKey' => $fieldKey, 'value' => $value];
        }
        return ResponseComposer::json(['list' => $list, 'total' => count($list)]);
    }

    private function assertType(string $type): void
    {
        if (!in_array($type, ['Contact', 'Account', 'Opportunity', 'BidarCareCard', 'BidarProduct'], true)) throw new BadRequest('Unsupported custom field entity.');
    }
}
