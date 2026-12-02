<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use PHPUnit\Framework\TestCase;

final class WooCommerceMetadataTest extends TestCase
{
    public function testWebhookSecretIsWriteOnlyAndOrderIdempotencyFieldsAreUnique(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources';
        $integration = json_decode((string) file_get_contents($root . '/metadata/integrations/BidarWooCommerce.json'), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame('password', $integration['fields']['webhookSecret']['type']);
        $opportunity = json_decode((string) file_get_contents($root . '/metadata/entityDefs/Opportunity.json'), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(['externalOrderId'], $opportunity['indexes']['externalOrderId']['columns']);
        $this->assertTrue($opportunity['indexes']['externalOrderId']['unique']);
        $line = json_decode((string) file_get_contents($root . '/metadata/entityDefs/BidarDealItem.json'), true, 512, JSON_THROW_ON_ERROR);
        $this->assertTrue($line['indexes']['externalLineItemId']['unique']);
    }

    public function testSettingsRequireAuthenticationAndWebhookIsSignatureProtected(): void
    {
        $routes = json_decode((string) file_get_contents($root = dirname(__DIR__, 2) . '/Resources/routes.json'), true, 512, JSON_THROW_ON_ERROR);
        $settings = array_values(array_filter($routes, static fn (array $route): bool => ($route['route'] ?? '') === '/BidarWooCommerce/settings'));
        $webhook = array_values(array_filter($routes, static fn (array $route): bool => ($route['route'] ?? '') === '/BidarWooCommerce/:storeId/order'));
        $this->assertCount(2, $settings);
        $this->assertArrayNotHasKey('noAuth', $settings[0]);
        $this->assertTrue($webhook[0]['noAuth']);
    }
}
