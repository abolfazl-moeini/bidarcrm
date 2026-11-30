<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\GetPaymentAutomationSettings;
use Espo\Modules\BidarSales\Api\PostPaymentAutomationSettings;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use Espo\ORM\TransactionManager;
use PHPUnit\Framework\TestCase;

/**
 * Integrations are provisioned on first save so a fresh install can open
 * the settings UI and persist without a manual database row.
 */
final class PaymentAutomationProvisioningTest extends TestCase
{
    private function request(array $body): Request
    {
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) $body);
        return $request;
    }

    private function userAndAcl(Acl $acl): User
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        return $user;
    }

    public function testGetReturnsDefaultsWhenIntegrationIsMissing(): void
    {
        $em = $this->createMock(EntityManager::class);
        $em->method('getEntityById')->with('Integration', 'BidarPayment')->willReturn(null);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('Integration', 'read')->willReturn(true);

        $payload = json_decode((string) (new GetPaymentAutomationSettings($em, $acl, $this->userAndAcl($acl)))->process($this->request([]))->getBody(), true);
        $this->assertFalse($payload['followUpEnabled']);
        $this->assertSame(3, $payload['followUpDays']);
        $this->assertFalse($payload['gatewayEnabled']);
    }

    public function testPostCreatesMissingIntegrationOnFirstSave(): void
    {
        $record = $this->createMock(Entity::class);
        $record->method('isNew')->willReturn(true);
        $saved = [];
        $record->method('set')->willReturnCallback(static function (string|array $field, mixed $value = null) use (&$saved, $record): Entity {
            foreach (is_array($field) ? $field : [$field => $value] as $key => $item) $saved[$key] = $item;
            return $record;
        });
        $transaction = $this->createMock(TransactionManager::class);
        $transaction->method('run')->willReturnCallback(static fn (callable $callback) => $callback());
        $em = $this->createMock(EntityManager::class);
        $em->method('getEntityById')->with('Integration', 'BidarPayment')->willReturn(null);
        $em->method('getNewEntity')->with('Integration')->willReturn($record);
        $em->method('getTransactionManager')->willReturn($transaction);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('Integration', 'edit')->willReturn(true);
        $acl->method('checkEntityCreate')->willReturn(true);

        $result = (new PostPaymentAutomationSettings($em, $acl, $this->userAndAcl($acl)))->process($this->request([
            'followUpEnabled' => true, 'followUpDays' => 3,
            'smsReminderEnabled' => true, 'smsReminderDays' => 1,
            'smsReminderTemplate' => 'یادآوری', 'gatewayEnabled' => false,
            'zarinpalMerchantId' => '', 'callbackUrl' => '',
        ]));
        $this->assertSame(200, $result->getStatusCode());
        $this->assertSame('BidarPayment', $saved['id'] ?? null);
        $this->assertTrue($saved['followUpEnabled'] ?? null);
    }
}
