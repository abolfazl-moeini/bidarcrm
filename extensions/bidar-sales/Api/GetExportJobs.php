<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Api;
use Espo\Core\Acl; use Espo\Core\Api\Action; use Espo\Core\Api\Request; use Espo\Core\Api\Response; use Espo\Core\Api\ResponseComposer; use Espo\Core\Exceptions\Forbidden; use Espo\Entities\User; use Espo\ORM\EntityManager;
final class GetExportJobs implements Action {
 public function __construct(private ?EntityManager $entityManager=null,private ?Acl $acl=null,private ?User $user=null){}
 public function process(Request $request): Response {
  if(!$this->entityManager||!$this->acl||!$this->user||!$this->acl->checkScope('BidarExportJob','read'))throw new Forbidden('Export history access is restricted.');
  $records=$this->entityManager->getRDBRepository('BidarExportJob')->order('exportedAt','DESC')->limit(0,100)->find();$list=[];$directory=rtrim((string)getcwd(),DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.'data'.DIRECTORY_SEPARATOR.'bidar-exports';
  foreach($records as $e){if(!$this->acl->checkEntityRead($e))continue;$expiry=strtotime((string)$e->get('expiresAt'));if($expiry===false||$expiry<time()){$path=$directory.DIRECTORY_SEPARATOR.basename($e->getId()).'.xlsx';if(is_file($path)&&!is_link($path))@unlink($path);continue;}$list[]=['id'=>$e->getId(),'createdAt'=>$e->get('exportedAt'),'moduleNames'=>$e->get('moduleNames'),'recordCount'=>(int)$e->get('recordCount'),'fileName'=>$e->get('fileName'),'expiresAt'=>$e->get('expiresAt'),'status'=>$e->get('status'),'assignedUserName'=>$e->get('assignedUserName')];}
  return ResponseComposer::json(['total'=>count($list),'list'=>$list]);
 }
}
