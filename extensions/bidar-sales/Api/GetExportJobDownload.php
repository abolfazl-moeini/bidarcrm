<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Api;
use Espo\Core\Acl; use Espo\Core\Api\Action; use Espo\Core\Api\Request; use Espo\Core\Api\Response; use Espo\Core\Api\ResponseComposer; use Espo\Core\Exceptions\Forbidden; use Espo\Core\Exceptions\NotFound; use Espo\Entities\User; use Espo\ORM\EntityManager;
final class GetExportJobDownload implements Action {
 public function __construct(private ?EntityManager $entityManager=null,private ?Acl $acl=null,private ?User $user=null){}
 public function process(Request $request): Response {if(!$this->entityManager||!$this->acl||!$this->user||!$this->acl->checkScope('BidarExportJob','read'))throw new Forbidden('Export download is restricted.');$id=(string)$request->getRouteParam('id');$job=$this->entityManager->getEntityById('BidarExportJob',$id);if(!$job||!$this->acl->checkEntityRead($job))throw new NotFound('Export job not found.');if(strtotime((string)$job->get('expiresAt'))<time())throw new NotFound('Export file has expired.');$path=rtrim((string)getcwd(),DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.'data'.DIRECTORY_SEPARATOR.'bidar-exports'.DIRECTORY_SEPARATOR.basename($id).'.xlsx';$contents=@file_get_contents($path);if(!is_string($contents))throw new NotFound('Export file is unavailable.');return ResponseComposer::empty()->setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')->setHeader('Content-Disposition','attachment; filename="'.basename((string)$job->get('fileName')).'"')->writeBody($contents);}
}
