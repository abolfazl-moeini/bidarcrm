<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use DateTimeImmutable;

final class CustomFieldValueValidator
{
    /** @param array<string, mixed> $definition */
    public function validate(array $definition, mixed $value): ?string
    {
        $text = is_scalar($value) ? (string) $value : '';
        if (($definition['required'] ?? false) && trim($text) === '') return 'A value is required.';
        if ($text === '') return null;
        return match ($definition['fieldType'] ?? '') {
            'int' => filter_var($text, FILTER_VALIDATE_INT) === false ? 'Value must be an integer.' : null,
            'enum' => in_array($text, $definition['options'] ?? [], true) ? null : 'Value is not an allowed option.',
            'bool' => in_array($text, ['true', 'false', '1', '0'], true) ? null : 'Value must be boolean.',
            'date' => $this->validDate($text) ? null : 'Value must be an ISO date.',
            'varchar', 'text' => null,
            default => 'Unsupported custom field type.',
        };
    }

    private function validDate(string $value): bool
    {
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        return $date !== false && $date->format('Y-m-d') === $value;
    }
}
