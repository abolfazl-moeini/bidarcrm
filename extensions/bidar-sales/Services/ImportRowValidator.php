<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Validates import payloads before any entity is created. */
final class ImportRowValidator
{
    /** @var array<string, list<string>> */
    private const FIELD_ALLOWLIST = [
        'Contact' => ['name', 'firstName', 'lastName', 'emailAddress', 'phoneNumber', 'title', 'description', 'assignedUserId', 'accountId'],
        'Account' => ['name', 'emailAddress', 'phoneNumber', 'website', 'industry', 'assignedUserId'],
        'Opportunity' => ['name', 'amount', 'stage', 'probability', 'closeDate', 'description', 'pipelineId', 'pipelineStageId', 'assignedUserId', 'contactId', 'accountId', 'bidarLeadSourceId', 'bidarLossReasonId'],
        'BidarCareCard' => ['name', 'cardType', 'status', 'priority', 'description', 'dateEnd', 'assignedUserId', 'contactId', 'accountId', 'opportunityId'],
        'BidarProduct' => ['name', 'sku', 'unitPrice', 'category', 'isActive'],
        'Task' => ['name', 'status', 'priority', 'dateStart', 'dateEnd', 'description', 'assignedUserId', 'parentType', 'parentId'],
        'Note' => ['post', 'parentType', 'parentId'],
    ];

    /** @param list<array<string, mixed>> $rows
     * @return list<array<string, mixed>>
     */
    public function validate(string $entityType, array $rows): array
    {
        if (!isset(self::FIELD_ALLOWLIST[$entityType])) {
            throw new \DomainException("Unsupported import entity: {$entityType}.");
        }

        $allowlist = self::FIELD_ALLOWLIST[$entityType];
        $required = match ($entityType) {
            'Contact' => ['lastName', 'phoneNumber'],
            'Note' => ['post'],
            default => ['name'],
        };
        $result = [];
        foreach ($rows as $index => $row) {
            $rowNumber = $index + 1;
            if (!is_array($row)) {
                throw new \DomainException("Import row {$rowNumber} must be an object.");
            }
            $unknown = array_diff(array_keys($row), $allowlist);
            if ($unknown !== []) {
                throw new \DomainException("Import row {$rowNumber} contains unsupported fields: " . implode(', ', $unknown));
            }

            $clean = [];
            foreach ($row as $field => $value) {
                if (!is_scalar($value) && $value !== null) {
                    throw new \DomainException("Import row {$rowNumber} field {$field} must be a scalar value.");
                }
                $clean[$field] = is_string($value) ? trim($value) : $value;
            }
            if ($entityType === 'Contact' && trim((string) ($clean['lastName'] ?? '')) === '' && trim((string) ($clean['name'] ?? '')) !== '') {
                $clean['lastName'] = trim((string) $clean['name']);
                unset($clean['name']);
            }
            foreach ($required as $field) {
                if (trim((string) ($clean[$field] ?? '')) === '') {
                    throw new \DomainException("Import row {$rowNumber} is missing required field {$field}.");
                }
            }
            if (isset($clean['phoneNumber']) && trim((string) $clean['phoneNumber']) !== '') {
                $phone = self::toAsciiDigits(trim((string) $clean['phoneNumber']));
                if (preg_match('/[eE][+-]?\d/', $phone) === 1) {
                    throw new \DomainException("Import row {$rowNumber} phoneNumber uses scientific notation.");
                }
                $normalized = preg_replace('/[\s()\-]/', '', $phone) ?? $phone;
                if (preg_match('/^\+?[0-9]{7,15}$/D', $normalized) !== 1) {
                    throw new \DomainException("Import row {$rowNumber} phoneNumber has an invalid format.");
                }
                $clean['phoneNumber'] = $normalized;
            }
            $result[] = $clean;
        }

        return $result;
    }

    private static function toAsciiDigits(string $value): string
    {
        return strtr($value, [
            '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
            '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
            '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
            '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
        ]);
    }
}
