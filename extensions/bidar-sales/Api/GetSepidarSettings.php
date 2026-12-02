<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Api;
use Espo\Core\Acl; use Espo\Core\Api\Action; use Espo\Core\Api\Request; use Espo\Core\Api\Response; use Espo\Core\Api\ResponseComposer; use Espo\Core\Exceptions\Forbidden; use Espo\Core\Exceptions\NotFound; use Espo\Entities\User; use Espo\ORM\EntityManager;
final class GetSepidarSettings implements Action {
 public function __construct(private ?EntityManager $entityManager=null, private ?Acl $acl=null, private ?User $user=null) {}
 public function process(Request $request): Response { if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration','read')) throw new Forbidden('ERP settings access is restricted.'); $e=$this->entityManager->getEntityById('Integration','BidarSepidar'); if (!$e) throw new NotFound('ERP integration is not initialized.'); if (!$this->acl->checkEntityRead($e)) throw new Forbidden('Access denied to ERP settings.'); $secret=(string)($e->get('password')??''); return ResponseComposer::json(['enabled'=>(bool)$e->get('enabled'),'host'=>(string)($e->get('host')??''),'port'=>(int)($e->get('port')??8080),'username'=>(string)($e->get('username')??''),'endpointPath'=>(string)($e->get('endpointPath')??'api/stock/{sku}'),'skuField'=>(string)($e->get('skuField')??'ItemCode'),'quantityField'=>(string)($e->get('quantityField')??'OnHand'),'minimumField'=>(string)($e->get('minimumField')??''),'hasPassword'=>$secret!=='','passwordMasked'=>$secret===''?'':'••••••••']); }
}
