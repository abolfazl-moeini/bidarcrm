<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\CustomFieldValueValidator;
use PHPUnit\Framework\TestCase;

final class CustomFieldValueValidatorTest extends TestCase
{
    public function testAcceptsAllowedEnumAndRejectsUnlistedValues(): void
    {
        $validator = new CustomFieldValueValidator();
        $definition = ['fieldType' => 'enum', 'options' => ['cash', 'card']];
        $this->assertNull($validator->validate($definition, 'card'));
        $this->assertSame('Value is not an allowed option.', $validator->validate($definition, 'wire'));
    }

    public function testValidatesRequiredIntegerBooleanAndIsoDateValues(): void
    {
        $validator = new CustomFieldValueValidator();
        $this->assertSame('A value is required.', $validator->validate(['fieldType' => 'varchar', 'required' => true], ''));
        $this->assertSame('Value must be an integer.', $validator->validate(['fieldType' => 'int'], '2.5'));
        $this->assertSame('Value must be boolean.', $validator->validate(['fieldType' => 'bool'], 'yes'));
        $this->assertSame('Value must be an ISO date.', $validator->validate(['fieldType' => 'date'], '2026-02-30'));
        $this->assertNull($validator->validate(['fieldType' => 'date'], '2026-02-28'));
    }
}
