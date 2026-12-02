<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\DeleteInvoiceDocument;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class DeleteInvoiceDocumentTest extends TestCase
{
    public function testRejectsInvoiceDeletionWhenAclDeniesAndDoesNotRemoveEntity(): void
    {
        $invoice = $this->createMock(Entity::class);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->with('BidarInvoiceDocument', 'invoice-1')->willReturn($invoice);
        $manager->expects(self::never())->method('removeEntity');
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityDelete')->with($invoice)->willReturn(false);
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->with('id')->willReturn('invoice-1');

        $this->expectException(Forbidden::class);
        (new DeleteInvoiceDocument($manager, $acl, $this->createMock(User::class)))->process($request);
    }
}
