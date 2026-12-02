<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use DateTimeImmutable;

/** Validates saved-filter rules and converts them to Espo search conditions. */
final class SavedFilterService
{
    /** @var array<string, list<string>> */
    private const FIELDS = [
        'Contact' => ['name', 'firstName', 'lastName', 'phoneNumber', 'emailAddress', 'accountId', 'assignedUserId', 'createdAt'],
        'Account' => ['name', 'website', 'phoneNumber', 'industry', 'assignedUserId', 'createdAt'],
        'Opportunity' => ['name', 'amount', 'probability', 'stage', 'closeDate', 'pipelineId', 'pipelineStageId', 'assignedUserId', 'currencyCode', 'createdAt', 'bidarLeadSourceId', 'lossReasonId', 'tags'],
    ];
    /** @var list<string> */
    private const DATE_FIELDS = ['createdAt', 'closeDate'];
    /** @var list<string> */
    private const NUMERIC_FIELDS = ['amount', 'probability'];

    /** @param list<array<string, mixed>> $rules @return array<string, mixed> */
    public function buildWhere(string $entityType, string $logicalOperator, array $rules, ?DateTimeImmutable $now = null): array
    {
        if (!isset(self::FIELDS[$entityType])) throw new \DomainException('Saved filter entity type is not supported.');
        $logical = strtoupper(trim($logicalOperator));
        if (!in_array($logical, ['AND', 'OR'], true)) throw new \DomainException('Saved filter logic must be AND or OR.');
        if ($rules === [] || count($rules) > 20) throw new \DomainException('Saved filters require between 1 and 20 rules.');
        $now ??= new DateTimeImmutable('now');
        $conditions = [];
        foreach ($rules as $rule) {
            if (is_object($rule)) $rule = get_object_vars($rule);
            if (!is_array($rule)) throw new \DomainException('Saved filter rule is invalid.');
            $field = trim((string) ($rule['field'] ?? ''));
            $operator = (string) ($rule['operator'] ?? '');
            if (!in_array($field, self::FIELDS[$entityType], true)) throw new \DomainException('Saved filter field is not allowed for this entity.');
            $conditions[] = $this->condition($field, $operator, $rule, $now);
        }
        return ['type' => strtolower($logical), 'value' => $conditions];
    }

    /** @param array<string, mixed> $rule @return array<string, mixed> */
    private function condition(string $field, string $operator, array $rule, DateTimeImmutable $now): array
    {
        $value = $rule['value'] ?? null;
        if (in_array($operator, ['withinLastDays', 'withinNextDays'], true) && !in_array($field, self::DATE_FIELDS, true)) throw new \DomainException('Dynamic date operators require a date field.');
        if (in_array($operator, ['greaterThan', 'lessThan'], true) && !in_array($field, self::NUMERIC_FIELDS, true)) throw new \DomainException('Numeric comparison requires a numeric field.');
        return match ($operator) {
            'equals' => $this->scalarCondition('equals', $field, $value),
            'notEquals' => $this->scalarCondition('notEquals', $field, $value),
            'contains' => $this->scalarCondition('contains', $field, $value),
            'greaterThan' => $this->numericCondition('greaterThan', $field, $value),
            'lessThan' => $this->numericCondition('lessThan', $field, $value),
            'isEmpty', 'isNotSet' => ['type' => 'isNull', 'attribute' => $field],
            'isSet' => ['type' => 'notNull', 'attribute' => $field],
            'withinLastDays' => ['type' => 'and', 'value' => [
                ['type' => 'greaterThanOrEquals', 'attribute' => $field, 'value' => $this->boundary($now, -$this->days($rule))],
                ['type' => 'lessThanOrEquals', 'attribute' => $field, 'value' => $now->format('Y-m-d H:i:s')],
            ]],
            'withinNextDays' => ['type' => 'and', 'value' => [
                ['type' => 'greaterThanOrEquals', 'attribute' => $field, 'value' => $now->format('Y-m-d H:i:s')],
                ['type' => 'lessThanOrEquals', 'attribute' => $field, 'value' => $this->boundary($now, $this->days($rule))],
            ]],
            default => throw new \DomainException('Saved filter operator is not supported.'),
        };
    }

    private function days(array $rule): int
    {
        $value = filter_var($rule['days'] ?? null, FILTER_VALIDATE_INT);
        if ($value === false || $value < 1 || $value > 3650) throw new \DomainException('Dynamic date range must be from 1 to 3650 days.');
        return $value;
    }

    private function boundary(DateTimeImmutable $now, int $offset): string
    {
        return $now->modify(($offset > 0 ? '+' : '') . $offset . ' days')->format('Y-m-d H:i:s');
    }

    private function scalarCondition(string $type, string $field, mixed $value): array
    {
        if (!is_scalar($value) || trim((string) $value) === '' || mb_strlen((string) $value) > 255) throw new \DomainException('Saved filter value is invalid.');
        return ['type' => $type, 'attribute' => $field, 'value' => (string) $value];
    }

    private function numericCondition(string $type, string $field, mixed $value): array
    {
        if (!is_numeric($value) || !is_finite((float) $value)) throw new \DomainException('Saved filter numeric value is invalid.');
        return ['type' => $type, 'attribute' => $field, 'value' => (float) $value];
    }
}
