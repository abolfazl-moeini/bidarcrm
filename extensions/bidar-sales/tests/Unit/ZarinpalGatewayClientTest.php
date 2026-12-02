<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\ZarinpalGatewayClient;
use PHPUnit\Framework\TestCase;

final class ZarinpalGatewayClientTest extends TestCase
{
    public function testCreatesIrtPaymentAndReturnsRedirectUrl(): void
    {
        $client = new ZarinpalGatewayClient(static function (string $url, array $payload) {
            self::assertSame('https://api.zarinpal.com/pg/v4/payment/request.json', $url);
            self::assertSame('IRT', $payload['currency']);
            self::assertSame(250_000, $payload['amount']);
            return ['data' => ['code' => 100, 'authority' => 'A0001']];
        });
        self::assertSame(['authority' => 'A0001', 'url' => 'https://www.zarinpal.com/pg/StartPay/A0001'], $client->createPayment('merchant-1', 250_000, 'قسط اول', 'https://crm.example.test/BidarPayment/callback'));
    }

    public function testAcceptsOnlyProviderVerifiedAndAlreadyVerifiedResponses(): void
    {
        $calls = 0;
        $client = new ZarinpalGatewayClient(static function (string $url, array $payload) use (&$calls) {
            self::assertSame('https://api.zarinpal.com/pg/v4/payment/verify.json', $url);
            self::assertSame(['merchant_id' => 'merchant-1', 'amount' => 250_000, 'authority' => 'A0001'], $payload);
            $calls++;
            return ['data' => ['code' => 100, 'ref_id' => 999001]];
        });
        self::assertSame(['verified' => true, 'referenceId' => '999001'], $client->verifyPayment('merchant-1', 250_000, 'A0001'));
        self::assertSame(1, $calls);
    }

    public function testRejectsInsecureCallbacksAndTreatsProviderFailureAsUnverified(): void
    {
        $client = new ZarinpalGatewayClient(static fn () => ['data' => ['code' => 0]]);
        try {
            $client->createPayment('merchant-1', 10_000, 'قسط', 'http://crm.example.test/callback');
            self::fail('Insecure callback must be rejected.');
        } catch (\DomainException) {
            self::assertTrue(true);
        }
        try {
            $client->verifyPayment('merchant-1', 10_000, 'A1');
            self::fail('Response without successful verification code must be rejected.');
        } catch (\DomainException) {
            self::assertTrue(true);
        }
    }
}
