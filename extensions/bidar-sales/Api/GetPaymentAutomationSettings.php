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
use Espo\ORM\EntityManager;

final class GetPaymentAutomationSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'read')) throw new Forbidden('Payment automation settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarPayment');
        if (!$integration) {
            return ResponseComposer::json([
                'followUpEnabled' => false,
                'followUpDays' => 3,
                'smsReminderEnabled' => false,
                'smsReminderDays' => 1,
                'smsReminderTemplate' => '',
                'gatewayEnabled' => false,
                'zarinpalMerchantId' => '',
                'callbackUrl' => '',
            ]);
        }
        if (!$this->acl->checkEntityRead($integration)) throw new Forbidden('Access denied to payment settings.');
        return ResponseComposer::json([
            'followUpEnabled' => (bool) $integration->get('followUpEnabled'),
            'followUpDays' => (int) ($integration->get('followUpDays') ?? 3),
            'smsReminderEnabled' => (bool) $integration->get('smsReminderEnabled'),
            'smsReminderDays' => (int) ($integration->get('smsReminderDays') ?? 1),
            'smsReminderTemplate' => (string) ($integration->get('smsReminderTemplate') ?? ''),
            'gatewayEnabled' => (bool) $integration->get('gatewayEnabled'),
            'zarinpalMerchantId' => (string) ($integration->get('zarinpalMerchantId') ?? ''),
            'callbackUrl' => (string) ($integration->get('callbackUrl') ?? ''),
        ]);
    }
}
