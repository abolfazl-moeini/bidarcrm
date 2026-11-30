<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\PaymentAutomationSettingsValidator;
use Espo\ORM\EntityManager;

final class PostPaymentAutomationSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'edit')) throw new Forbidden('Payment automation settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarPayment');
        if (!$integration) {
            $integration = $this->entityManager->getNewEntity('Integration');
            $integration->set('id', 'BidarPayment');
            if (!$this->acl->checkEntityCreate($integration)) throw new Forbidden('Access denied to payment settings.');
        } elseif (!$this->acl->checkEntityEdit($integration)) {
            throw new Forbidden('Access denied to payment settings.');
        }
        $settings = (new PaymentAutomationSettingsValidator())->validate((array) $request->getParsedBody());
        \Espo\Modules\BidarSales\Services\EntityFieldSetter::set($integration, $settings);
        $this->entityManager->saveEntity($integration);
        return ResponseComposer::json(['success' => true]);
    }
}
