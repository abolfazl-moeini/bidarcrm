<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostConvertInvoice;
use Espo\Modules\BidarSales\Api\PostCloneInvoice;
use Espo\Modules\BidarSales\Api\PostInvoiceDocument;
use Espo\ORM\Entity;
use Espo\ORM\EntityCollection;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use Espo\ORM\TransactionManager;
use PHPUnit\Framework\TestCase;

final class InvoiceDocumentActionsTest extends TestCase
{
    public function testCreatesProformaFromParentOpportunityWithoutItemLevelReadAccess(): void
    {
        $opportunity = $this->createMock(Entity::class);
        $opportunity->method('get')->willReturnCallback(static fn (string $key): mixed => match ($key) {
            'name' => 'معامله آزمایشی',
            'amount' => 0,
            'contactId' => null,
            'accountId' => null,
            default => null,
        });

        $itemOne = $this->createMock(Entity::class);
        $itemOne->method('get')->with('lineTotal')->willReturn(100);
        $itemTwo = $this->createMock(Entity::class);
        $itemTwo->method('get')->with('lineTotal')->willReturn(200);

        $itemBuilder = $this->createMock(RDBSelectBuilder::class);
        $itemBuilder->method('find')->willReturn(new EntityCollection([$itemOne, $itemTwo]));
        $itemRepository = $this->createMock(RDBRepository::class);
        $itemRepository->method('where')->with(['opportunityId' => 'deal-1'])->willReturn($itemBuilder);

        $document = $this->createMock(Entity::class);
        $document->method('getId')->willReturn('invoice-1');

        $acl = $this->createMock(Acl::class);
        // Only the parent opportunity is an authorization boundary. Reading a
        // deal item must not be required to invoice it.
        $acl->expects(self::once())->method('checkEntityRead')->with($opportunity)->willReturn(true);
        $acl->method('checkEntityCreate')->with($document)->willReturn(true);

        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->willReturnMap([
            ['Opportunity', 'deal-1', $opportunity],
            ['Integration', 'BidarInvoicePrint', null],
        ]);
        $manager->method('getRDBRepository')->with('BidarDealItem')->willReturn($itemRepository);
        $manager->method('getNewEntity')->with('BidarInvoiceDocument')->willReturn($document);
        $manager->expects(self::once())->method('saveEntity')->with($document);

        $user = $this->createMock(User::class);
        $user->method('getId')->willReturn('user-1');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['opportunityId' => 'deal-1']);

        $response = (new PostInvoiceDocument($manager, $acl, $user))->process($request);

        self::assertSame(201, $response->getStatusCode());
        self::assertStringContainsString('"total":300', (string) $response->getBody());
    }

    public function testConvertsAnIssuedProformaOnce(): void
    {
        $invoice = $this->createMock(Entity::class);
        $invoice->method('get')->willReturnMap([['documentType', 'Proforma'], ['status', 'Issued'], ['name', 'پیش‌فاکتور'], ['total', 500]]);
        $invoice->expects(self::once())->method('set')->with('documentType', 'Invoice');
        $invoice->method('getId')->willReturn('invoice-1');
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityEdit')->with($invoice)->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->with('BidarInvoiceDocument', 'invoice-1')->willReturn($invoice);
        $manager->expects(self::once())->method('saveEntity')->with($invoice);
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->with('id')->willReturn('invoice-1');

        (new PostConvertInvoice($manager, $acl, $this->createMock(User::class)))->process($request);
    }

    public function testRejectsSecondConversion(): void
    {
        $invoice = $this->createMock(Entity::class);
        $invoice->method('get')->willReturnMap([['documentType', 'Invoice'], ['status', 'Issued']]);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityEdit')->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->willReturn($invoice);
        $manager->expects(self::never())->method('saveEntity');
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->willReturn('invoice-1');

        $this->expectException(BadRequest::class);
        (new PostConvertInvoice($manager, $acl, $this->createMock(User::class)))->process($request);
    }

    public function testClonesWithoutConvertingTheSource(): void
    {
        $source = $this->createMock(Entity::class);
        $source->method('get')->willReturnMap([
            ['name', 'پیش‌فاکتور'], ['opportunityId', 'deal-1'], ['subtotal', 500], ['globalDiscount', 0],
            ['customerDiscount', 0], ['customerDiscountPercent', 0], ['taxPercent', 0], ['taxableAmount', 500], ['taxAmount', 0], ['total', 500],
        ]);
        $source->method('getId')->willReturn('source-1');
        $copy = $this->createMock(Entity::class);
        $values = [];
        $copy->expects(self::exactly(14))->method('set')->willReturnCallback(static function (string $key, mixed $value) use (&$values, $copy): Entity { $values[$key] = $value; return $copy; });
        $copy->method('getId')->willReturn('copy-1');
        $copy->method('get')->willReturnMap([['name', 'پیش‌فاکتور - کپی'], ['total', 500], ['numberLabel', 'INV-12']]);
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnMap([['nextNumber', 20], ['numberPrefix', 'INV-'], ['releasedNumbers', [12]]]);
        $integration->expects(self::exactly(2))->method('set')->willReturnCallback(static fn (string $key, mixed $value): Entity => $integration);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityRead')->with($source)->willReturn(true);
        $acl->method('checkEntityCreate')->with($copy)->willReturn(true);
        $acl->method('checkScope')->with('Integration', 'edit')->willReturn(true);
        $acl->method('checkEntityEdit')->with($integration)->willReturn(true);
        $transaction = $this->createMock(TransactionManager::class);
        $transaction->expects(self::once())->method('run')->willReturnCallback(static fn (callable $callback) => $callback());
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->willReturnMap([['BidarInvoiceDocument', 'source-1', $source], ['Integration', 'BidarInvoicePrint', $integration]]);
        $manager->method('getNewEntity')->with('BidarInvoiceDocument')->willReturn($copy);
        $manager->method('getTransactionManager')->willReturn($transaction);
        $manager->expects(self::exactly(2))->method('saveEntity')->willReturnCallback(static function (Entity $entity) use ($copy, $integration): void { self::assertContains($entity, [$copy, $integration]); });
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->willReturn('source-1');

        (new PostCloneInvoice($manager, $acl, $this->createMock(User::class)))->process($request);
        self::assertSame('Proforma', $values['documentType']);
        self::assertSame('deal-1', $values['opportunityId']);
        self::assertSame(500, $values['total']);
        self::assertSame(12, $values['number']);
        self::assertSame('INV-12', $values['numberLabel']);
    }
}
