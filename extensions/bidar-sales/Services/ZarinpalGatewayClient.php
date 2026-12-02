<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use DomainException;
use RuntimeException;

final class ZarinpalGatewayClient
{
    private const API_BASE = 'https://api.zarinpal.com/pg/v4/payment/';
    private const PAY_BASE = 'https://www.zarinpal.com/pg/StartPay/';

    /** @param null|callable(string, array<string, mixed>):array<string, mixed> $transport */
    public function __construct(private $transport = null) {}

    /** @return array{authority:string,url:string} */
    public function createPayment(string $merchantId, int $amount, string $description, string $callbackUrl): array
    {
        if (trim($merchantId) === '' || $amount < 10_000 || trim($description) === '' || filter_var($callbackUrl, FILTER_VALIDATE_URL) === false || !str_starts_with($callbackUrl, 'https://')) {
            throw new DomainException('ZarinPal payment request fields are invalid.');
        }
        $response = $this->post('request.json', [
            'merchant_id' => $merchantId,
            'amount' => $amount,
            'currency' => 'IRT',
            'description' => mb_substr($description, 0, 255),
            'callback_url' => $callbackUrl,
        ]);
        if (($response['data']['code'] ?? null) !== 100 || !is_string($response['data']['authority'] ?? null) || $response['data']['authority'] === '') {
            throw new DomainException('ZarinPal could not create the payment request.');
        }
        $authority = $response['data']['authority'];
        return ['authority' => $authority, 'url' => self::PAY_BASE . rawurlencode($authority)];
    }

    /** @return array{verified:bool,referenceId:string} */
    public function verifyPayment(string $merchantId, int $amount, string $authority): array
    {
        if (trim($merchantId) === '' || $amount < 10_000 || trim($authority) === '') {
            throw new DomainException('ZarinPal payment verification fields are invalid.');
        }
        $response = $this->post('verify.json', ['merchant_id' => $merchantId, 'amount' => $amount, 'authority' => $authority]);
        $code = $response['data']['code'] ?? null;
        if (!in_array($code, [100, 101], true)) throw new DomainException('ZarinPal did not verify this payment.');
        return ['verified' => true, 'referenceId' => (string) ($response['data']['ref_id'] ?? '')];
    }

    /** @param array<string, mixed> $payload @return array<string, mixed> */
    private function post(string $path, array $payload): array
    {
        if (is_callable($this->transport)) return ($this->transport)(self::API_BASE . $path, $payload);
        $context = stream_context_create(['http' => [
            'method' => 'POST',
            'header' => "Content-Type: application/json\r\nAccept: application/json\r\n",
            'content' => json_encode($payload, JSON_THROW_ON_ERROR),
            'timeout' => 10,
            'ignore_errors' => true,
        ]]);
        $body = file_get_contents(self::API_BASE . $path, false, $context);
        if ($body === false) throw new RuntimeException('ZarinPal service is unavailable.');
        $decoded = json_decode($body, true);
        if (!is_array($decoded)) throw new RuntimeException('ZarinPal returned an invalid response.');
        return $decoded;
    }
}
