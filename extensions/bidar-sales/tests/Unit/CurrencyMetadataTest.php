<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use PHPUnit\Framework\TestCase;

final class CurrencyMetadataTest extends TestCase
{
    public function testCurrencyEntityDefinesIsoRatePrecisionAndBaseFlag(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata';
        $definition = json_decode((string) file_get_contents($root . '/entityDefs/BidarCurrency.json'), true);

        $this->assertSame('varchar', $definition['fields']['code']['type']);
        $this->assertSame('float', $definition['fields']['exchangeRate']['type']);
        $this->assertSame('int', $definition['fields']['precision']['type']);
        $this->assertSame('bool', $definition['fields']['isBase']['type']);
        $this->assertFileExists(dirname(__DIR__, 2) . '/Controllers/BidarCurrency.php');
        $routes = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Resources/routes.json'), true);
        $this->assertContains(['route' => '/BidarCurrency', 'method' => 'post', 'actionClassName' => 'Espo\\Modules\\BidarSales\\Api\\PostCurrency'], $routes);
        $this->assertContains(['route' => '/BidarCurrency/:id', 'method' => 'put', 'actionClassName' => 'Espo\\Modules\\BidarSales\\Api\\PutCurrency'], $routes);
    }
}
