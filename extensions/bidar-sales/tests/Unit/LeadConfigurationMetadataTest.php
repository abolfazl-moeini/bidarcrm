<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use PHPUnit\Framework\TestCase;

final class LeadConfigurationMetadataTest extends TestCase
{
    public function testConfigurationDictionariesAreAclProtectedEntities(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata';
        foreach (['BidarLeadSource', 'BidarLossReason', 'BidarCustomerGroup'] as $entity) {
            $scope = json_decode((string) file_get_contents("{$root}/scopes/{$entity}.json"), true);
            $this->assertTrue($scope['entity'] ?? false);
            $this->assertTrue($scope['acl'] ?? false);
            $definition = json_decode((string) file_get_contents("{$root}/entityDefs/{$entity}.json"), true);
            $this->assertTrue($definition['fields']['name']['required'] ?? false);
            $this->assertTrue($definition['fields']['isActive']['default'] ?? false);
        }
    }

    public function testLeadSourceAdvertisingCostIsNonNegativeAndCustomerGroupsCanNest(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata/entityDefs';
        $source = json_decode((string) file_get_contents("{$root}/BidarLeadSource.json"), true);
        $this->assertSame('currency', $source['fields']['adCost']['type'] ?? null);
        $this->assertSame(0, $source['fields']['adCost']['min'] ?? null);

        $group = json_decode((string) file_get_contents("{$root}/BidarCustomerGroup.json"), true);
        $this->assertSame('BidarCustomerGroup', $group['links']['parent']['entity'] ?? null);
        $this->assertSame('parent', $group['links']['children']['foreign'] ?? null);
    }

    public function testOpportunityCanLinkConfiguredLeadSourceAndLossReason(): void
    {
        $file = dirname(__DIR__, 2) . '/Resources/metadata/entityDefs/Opportunity.json';
        $definition = json_decode((string) file_get_contents($file), true);
        $this->assertSame('BidarLeadSource', $definition['links']['bidarLeadSource']['entity'] ?? null);
        $this->assertSame('BidarLossReason', $definition['links']['bidarLossReason']['entity'] ?? null);
    }

    public function testInvoiceAndInstallmentScopesAndDefinitionsExist(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata';
        foreach (['BidarInvoiceDocument', 'BidarPaymentInstallment'] as $entity) {
            $scope = json_decode((string) file_get_contents("{$root}/scopes/{$entity}.json"), true);
            $this->assertTrue($scope['entity'] ?? false);
            $this->assertTrue($scope['acl'] ?? false);
            $definition = json_decode((string) file_get_contents("{$root}/entityDefs/{$entity}.json"), true);
            $this->assertArrayHasKey('opportunity', $definition['fields'] ?? []);
        }
    }

    public function testInstallmentPaymentStateIsReadOnlyAndAutomationHasSafeDefaults(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata';
        $installment = json_decode((string) file_get_contents("{$root}/entityDefs/BidarPaymentInstallment.json"), true);
        $this->assertTrue($installment['fields']['status']['readOnly'] ?? false);
        $this->assertTrue($installment['fields']['paymentUrl']['readOnly'] ?? false);
        $integration = json_decode((string) file_get_contents("{$root}/integrations/BidarPayment.json"), true);
        $this->assertFalse($integration['fields']['smsReminderEnabled']['default'] ?? true);
        $this->assertSame(3, $integration['fields']['followUpDays']['default'] ?? null);
    }

    public function testContactAndAccountDiscountPercentAreBounded(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata/entityDefs';
        foreach (['Contact', 'Account'] as $entity) {
            $definition = json_decode((string) file_get_contents("{$root}/{$entity}.json"), true);
            $field = $definition['fields']['customerDiscountPercent'] ?? [];
            $this->assertSame('float', $field['type'] ?? null, $entity);
            $this->assertSame(0, $field['min'] ?? null, $entity);
            $this->assertSame(100, $field['max'] ?? null, $entity);
        }
    }

    public function testCustomFieldDefinitionsSupportAllFiveTargetEntities(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata';
        $scope = json_decode((string) file_get_contents("{$root}/scopes/BidarCustomField.json"), true);
        $this->assertTrue($scope['acl'] ?? false);
        $definition = json_decode((string) file_get_contents("{$root}/entityDefs/BidarCustomField.json"), true);
        $this->assertSame(['Contact', 'Account', 'Opportunity', 'BidarCareCard', 'BidarProduct'], $definition['fields']['entityType']['options'] ?? []);
        $this->assertSame(['varchar', 'text', 'int', 'enum', 'date', 'bool'], $definition['fields']['fieldType']['options'] ?? []);
    }

    public function testCustomFieldStorageLivesOnAclProtectedBusinessEntities(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata/entityDefs';
        foreach (['Contact', 'Account', 'Opportunity', 'BidarProduct', 'BidarCareCard'] as $entity) {
            $definition = json_decode((string) file_get_contents("{$root}/{$entity}.json"), true);
            $this->assertSame('jsonArray', $definition['fields']['bidarCustomFieldValues']['type'] ?? null, $entity);
        }
    }

    public function testCareCardsExposeConfiguredTypesPrioritiesAndRelatedRecords(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources';
        $scope = json_decode((string) file_get_contents("{$root}/metadata/scopes/BidarCareCard.json"), true);
        $this->assertTrue($scope['acl'] ?? false);
        $definition = json_decode((string) file_get_contents("{$root}/metadata/entityDefs/BidarCareCard.json"), true);
        $this->assertSame(['Activity', 'Kanban', 'Ticket'], $definition['fields']['cardType']['options'] ?? []);
        $this->assertSame(['Low', 'Normal', 'High', 'Urgent'], $definition['fields']['priority']['options'] ?? []);
        $this->assertSame('User', $definition['links']['assignedUser']['entity'] ?? null);
        $this->assertSame('Opportunity', $definition['links']['opportunity']['entity'] ?? null);
    }

    public function testNoteHashtagsAreUniqueAclProtectedPresets(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata';
        $scope = json_decode((string) file_get_contents("{$root}/scopes/BidarNoteHashtag.json"), true);
        $this->assertTrue($scope['acl'] ?? false);
        $definition = json_decode((string) file_get_contents("{$root}/entityDefs/BidarNoteHashtag.json"), true);
        $this->assertTrue($definition['fields']['name']['required'] ?? false);
        $this->assertSame(['name'], $definition['indexes']['name']['columns'] ?? []);
    }
}
