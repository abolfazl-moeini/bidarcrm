<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Tests\Unit;
use Espo\Core\Acl; use Espo\Core\Api\Request; use Espo\Core\Exceptions\Forbidden; use Espo\Core\Exceptions\NotFound; use Espo\Entities\User; use Espo\Modules\BidarSales\Api\GetExportJobDownload; use Espo\Modules\BidarSales\Api\PostExportJob; use Espo\ORM\Entity; use Espo\ORM\EntityManager; use PHPUnit\Framework\TestCase;
final class ExportJobAccessTest extends TestCase
{
 public function testExportCreationFailsClosedWithoutAclDependencies():void{$this->expectException(Forbidden::class);(new PostExportJob())->process($this->createMock(Request::class));}
 public function testDownloadRejectsAnExportJobTheUserCannotRead():void{$user=$this->createMock(User::class);$acl=$this->createMock(Acl::class);$acl->method('checkScope')->with('BidarExportJob','read')->willReturn(true);$entity=$this->createMock(Entity::class);$manager=$this->createMock(EntityManager::class);$manager->method('getEntityById')->with('BidarExportJob','secret-job')->willReturn($entity);$acl->method('checkEntityRead')->with($entity)->willReturn(false);$request=$this->createMock(Request::class);$request->method('getRouteParam')->with('id')->willReturn('secret-job');$this->expectException(NotFound::class);(new GetExportJobDownload($manager,$acl,$user))->process($request);}
}
