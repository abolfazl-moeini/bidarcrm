<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Sms;

use Closure;
use Espo\Core\Sms\Sms;
use Espo\Modules\BidarIran\Support\IranPhoneNormalizer;
use Espo\ORM\EntityManager;
use RuntimeException;

/** SMS sender for Mediana's REST API. */
final class MedianaSender implements DirectSmsSender
{
    private string $apiKey;
    private ?string $senderLine;
    private IranPhoneNormalizer $normalizer;
    private Closure $httpClient;

    /** @param ?Closure(string, array<string, mixed>): array{status: int, body: string} $httpClient */
    public function __construct(?string $apiKey = null, ?string $senderLine = null, ?Closure $httpClient = null, ?IranPhoneNormalizer $normalizer = null, ?EntityManager $entityManager = null)
    {
        if (($apiKey === null || $apiKey === '') && $entityManager !== null) {
            try {
                $line = $entityManager->getRDBRepository('BidarSmsLine')->where(['isDefault' => true, 'provider' => 'Mediana'])->findOne();
                if ($line !== null) {
                    $apiKey = (string) ($line->get('apiKey') ?? '');
                    $senderLine = $senderLine ?? ($line->has('senderLine') ? (string) $line->get('senderLine') : null);
                }
            } catch (\Throwable) {
                // Older installations may not have SMS line metadata yet.
            }
        }
        $this->apiKey = trim($apiKey ?? '');
        $this->senderLine = $senderLine;
        $this->normalizer = $normalizer ?? new IranPhoneNormalizer();
        $this->httpClient = $httpClient ?? self::defaultHttpClient();
    }

    public function send(Sms $sms): void
    {
        foreach ($sms->getToNumberList() as $number) $this->sendDirect($number, $sms->getBody());
    }

    public function sendDirect(string $phone, string $message): bool
    {
        if ($this->apiKey === '') throw new RuntimeException('Mediana SMS dispatch failed: API key is not configured.');
        $recipient = $this->normalizer->toLocalMobile($phone);
        if ($recipient === null) throw new RuntimeException('Invalid Iranian mobile phone number.');
        $message = trim($message);
        if ($message === '') throw new RuntimeException('SMS message must not be empty.');
        $payload = ['recipients' => [$recipient], 'messageText' => $message];
        if ($this->senderLine !== null && trim($this->senderLine) !== '') $payload['sendingNumber'] = trim($this->senderLine);
        try {
            $response = ($this->httpClient)('https://api.mediana.ir/sms/v1/send/sms', [
                'headers' => ['X-API-KEY' => $this->apiKey, 'Accept' => 'application/json', 'Content-Type' => 'application/json'],
                'payload' => $payload,
            ]);
            $status = (int) ($response['status'] ?? 0);
            if ($status < 200 || $status >= 300) throw new RuntimeException("HTTP {$status}");
            $body = trim((string) ($response['body'] ?? ''));
            if ($body !== '') {
                $decoded = json_decode($body, true, 512, JSON_THROW_ON_ERROR);
                if (isset($decoded['meta']['code']) && $decoded['meta']['code'] !== 'OK') throw new RuntimeException((string) ($decoded['meta']['errorMessage'] ?? $decoded['meta']['code']));
                if (($decoded['data']['succeed'] ?? true) === false) throw new RuntimeException((string) ($decoded['meta']['errorMessage'] ?? 'provider rejected request'));
            }
            return true;
        } catch (\Throwable $error) {
            $detail = str_replace($this->apiKey, '***', $error->getMessage());
            throw new RuntimeException('Mediana SMS dispatch failed: ' . $detail);
        }
    }

    private static function defaultHttpClient(): Closure
    {
        return static function (string $url, array $options): array {
            $ch = curl_init($url);
            if ($ch === false) throw new RuntimeException('Unable to initialize secure cURL request.');
            $headers = [];
            foreach (($options['headers'] ?? []) as $name => $value) $headers[] = $name . ': ' . $value;
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST => true,
                CURLOPT_HTTPHEADER => $headers,
                CURLOPT_POSTFIELDS => json_encode($options['payload'] ?? [], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
                CURLOPT_TIMEOUT => 10,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            ]);
            $body = curl_exec($ch);
            $errno = curl_errno($ch);
            $error = curl_error($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            if ($errno !== 0) throw new RuntimeException("cURL error ({$errno}): {$error}");
            return ['status' => $status, 'body' => is_string($body) ? $body : ''];
        };
    }
}
