<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Exceptions\BadRequest;
use Espo\Modules\BidarSales\Services\PaymentAutomationSettingsValidator;
use PHPUnit\Framework\TestCase;

final class PaymentAutomationSettingsValidatorTest extends TestCase
{
    public function testAcceptsBoundedSettingsAndTrimsTemplate(): void
    {
        $settings = (new PaymentAutomationSettingsValidator())->validate([
            'followUpEnabled' => true,
            'followUpDays' => '5',
            'smsReminderEnabled' => true,
            'smsReminderDays' => '0',
            'smsReminderTemplate' => '  یادآوری قسط  ',
            'gatewayEnabled' => true,
            'zarinpalMerchantId' => 'merchant-1',
            'callbackUrl' => 'https://crm.example.test/BidarPayment/callback',
        ]);
        self::assertSame(['followUpEnabled' => true, 'followUpDays' => 5, 'smsReminderEnabled' => true, 'smsReminderDays' => 0, 'smsReminderTemplate' => 'یادآوری قسط', 'gatewayEnabled' => true, 'zarinpalMerchantId' => 'merchant-1', 'callbackUrl' => 'https://crm.example.test/BidarPayment/callback'], $settings);
    }

    public function testRequiresMessageTemplateWhenSmsIsEnabled(): void
    {
        $this->expectException(BadRequest::class);
        (new PaymentAutomationSettingsValidator())->validate([
            'followUpEnabled' => false, 'followUpDays' => 3,
            'smsReminderEnabled' => true, 'smsReminderDays' => 1,
            'smsReminderTemplate' => '',
            'gatewayEnabled' => false, 'zarinpalMerchantId' => '', 'callbackUrl' => '',
        ]);
    }
}
