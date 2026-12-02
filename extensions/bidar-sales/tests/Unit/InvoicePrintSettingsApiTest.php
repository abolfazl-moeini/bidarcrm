<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostInvoicePrintSettings;
use Espo\Modules\BidarSales\Api\GetInvoicePrintSettings;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class InvoicePrintSettingsApiTest extends TestCase
{
    public function testPersistsValidatedSettingsAfterAclChecks(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->with('nextNumber')->willReturn(10);
        $integration->expects(self::exactly(4))->method('set')->willReturnCallback(static function (string $name, mixed $value) use ($integration): Entity {
            static::assertContains($name, ['bordered', 'orientation', 'numberPrefix', 'nextNumber']);
            return $integration;
        });
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('Integration', 'edit')->willReturn(true);
        $acl->method('checkEntityEdit')->with($integration)->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->with('Integration', 'BidarInvoicePrint')->willReturn($integration);
        $manager->expects(self::once())->method('saveEntity')->with($integration);
        $body = (object) ['bordered' => false, 'orientation' => 'landscape', 'numberPrefix' => 'INV-', 'nextNumber' => 12];
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn($body);

        $response = (new PostInvoicePrintSettings($manager, $acl, $this->createMock(User::class)))->process($request);
        self::assertSame(200, $response->getStatusCode());
    }

    public function testRejectsInvalidOrientationWithoutSaving(): void
    {
        $integration = $this->createMock(Entity::class);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityEdit')->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->willReturn($integration);
        $manager->expects(self::never())->method('saveEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['bordered' => true, 'orientation' => 'diagonal', 'numberPrefix' => '', 'nextNumber' => 1]);
        $this->expectException(BadRequest::class);
        (new PostInvoicePrintSettings($manager, $acl, $this->createMock(User::class)))->process($request);
    }

    public function testCannotMoveNextInvoiceNumberBackwards(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->with('nextNumber')->willReturn(15);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $acl->method('checkEntityEdit')->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->willReturn($integration);
        $manager->expects(self::never())->method('saveEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['bordered' => true, 'orientation' => 'portrait', 'numberPrefix' => '', 'nextNumber' => 12]);
        $this->expectException(BadRequest::class);
        (new PostInvoicePrintSettings($manager, $acl, $this->createMock(User::class)))->process($request);
    }

    public function testRegistersInvoiceTemplateWithBrandingAndPrintColumns(): void
    {
        $root = dirname(__DIR__, 2);
        $template = json_decode((string) file_get_contents($root . '/Resources/metadata/entityDefs/BidarInvoiceTemplate.json'), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame('url', $template['fields']['logoUrl']['type']);
        self::assertSame('url', $template['fields']['sealUrl']['type']);
        self::assertSame('array', $template['fields']['columns']['type']);
        self::assertSame(['Invoice', 'Proforma'], $template['fields']['documentType']['options']);
    }

    public function testInvoiceTemplateHasEspoRecordControllerForCrudApi(): void
    {
        $controllerFile = dirname(__DIR__, 2) . '/Controllers/BidarInvoiceTemplate.php';
        self::assertFileExists($controllerFile, 'The generic /BidarInvoiceTemplate CRUD API requires its Espo record controller.');
        $controller = file_get_contents($controllerFile);
        self::assertIsString($controller);
        self::assertStringContainsString('class BidarInvoiceTemplate extends Record', $controller);
    }

    public function testInvoiceTemplateAndPaymentTransactionsUseValidDefaultSortFields(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata/entityDefs/';
        foreach (['BidarInvoiceTemplate', 'BidarPaymentTransaction'] as $entity) {
            $definition = json_decode((string) file_get_contents($root . $entity . '.json'), true, 512, JSON_THROW_ON_ERROR);
            $sort = $definition['collection']['orderBy'] ?? null;
            self::assertArrayHasKey($sort, $definition['fields'], $entity . ' collection default sort must refer to a defined field.');
        }
    }

    public function testPrintSettingsExposeReleasedNumbersForReuseVerification(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnMap([
            ['bordered', true], ['orientation', 'portrait'], ['numberPrefix', 'INV-'], ['nextNumber', 9], ['releasedNumbers', [4, 7]],
        ]);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('Integration', 'read')->willReturn(true);
        $acl->method('checkEntityRead')->with($integration)->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->with('Integration', 'BidarInvoicePrint')->willReturn($integration);
        $response = (new GetInvoicePrintSettings($manager, $acl, $this->createMock(User::class)))->process($this->createMock(Request::class));
        $body = json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame([4, 7], $body['releasedNumbers'] ?? null);
    }
}
