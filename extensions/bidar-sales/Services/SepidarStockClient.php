<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Restricts ERP stock lookups to explicitly configured private IPv4 endpoints. */
final class SepidarStockClient
{
    public function validate(string $host, int $port, string $path): void
    {
        $ip = trim($host);
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false || filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false) throw new \DomainException('ERP host must be a private IPv4 address.');
        if ($port < 1 || $port > 65535 || !str_contains($path, '{sku}') || preg_match('/^[\w\/.{}-]+$/', $path) !== 1 || str_contains($path, '..')) throw new \DomainException('ERP endpoint path or port is invalid.');
    }
    public function fetch(string $host, int $port, string $path, string $username, string $password, string $sku): array
    {
        $this->validate($host, $port, $path);
        $ip = trim($host);
        if (!function_exists('curl_init')) throw new \RuntimeException('ERP stock lookup is unavailable.');
        $url = 'http://' . $ip . ':' . $port . '/' . ltrim(str_replace('{sku}', rawurlencode($sku), $path), '/');
        $handle = curl_init($url);
        curl_setopt_array($handle, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 5, CURLOPT_FOLLOWLOCATION => false, CURLOPT_HTTPAUTH => CURLAUTH_BASIC, CURLOPT_USERPWD => $username . ':' . $password, CURLOPT_HTTPHEADER => ['Accept: application/json']]);
        $body = curl_exec($handle);
        $status = (int) curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        curl_close($handle);
        if (!is_string($body) || $status < 200 || $status >= 300) throw new \RuntimeException('ERP stock lookup failed.');
        $data = json_decode($body, true);
        if (!is_array($data)) throw new \RuntimeException('ERP returned an invalid stock response.');
        return $data;
    }
}
