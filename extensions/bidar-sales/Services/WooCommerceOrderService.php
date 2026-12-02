<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Validates WooCommerce webhook order data and maps it to BidarCRM fields. */
final class WooCommerceOrderService
{
    private const STATUSES = ['pending', 'processing', 'on-hold', 'completed', 'cancelled', 'refunded', 'failed', 'draft'];

    /** @param array<string, mixed> $payload @param array<string, string> $statusMapping @return array<string, mixed> */
    public function normalizeOrder(array $payload, string $storeId, array $statusMapping, float $rialToTomanFactor): array
    {
        $id = $payload['id'] ?? null;
        $status = strtolower(trim((string) ($payload['status'] ?? '')));
        $total = $payload['total'] ?? null;
        $currency = strtoupper(trim((string) ($payload['currency'] ?? '')));
        if (!is_numeric($id) || (int) $id < 1 || trim($storeId) === '' || !in_array($status, self::STATUSES, true)) throw new \DomainException('WooCommerce order identity or status is invalid.');
        if (!is_numeric($total) || !is_finite((float) $total) || (float) $total < 0) throw new \DomainException('WooCommerce order amount is invalid.');
        if (!in_array($currency, ['IRR', 'IRT', 'TOMAN'], true)) throw new \DomainException('WooCommerce currency must be IRR or Toman.');
        if (!is_finite($rialToTomanFactor) || $rialToTomanFactor <= 0 || $rialToTomanFactor > 1) throw new \DomainException('Rial to Toman conversion factor is invalid.');
        $stageId = $statusMapping[$status] ?? null;
        if (!is_string($stageId) || $stageId === '') throw new \DomainException('WooCommerce order status has no mapped pipeline stage.');

        $billing = is_array($payload['billing'] ?? null) ? $payload['billing'] : [];
        $firstName = trim((string) ($billing['first_name'] ?? ''));
        $lastName = trim((string) ($billing['last_name'] ?? ''));
        $items = [];
        foreach (($payload['line_items'] ?? []) as $line) {
            if (is_object($line)) $line = get_object_vars($line);
            if (!is_array($line)) throw new \DomainException('WooCommerce line item is invalid.');
            $quantity = $line['quantity'] ?? null;
            $price = $line['price'] ?? null;
            if (!is_numeric($quantity) || !is_finite((float) $quantity) || (float) $quantity <= 0 || !is_numeric($price) || !is_finite((float) $price) || (float) $price < 0) throw new \DomainException('WooCommerce line item quantity or price is invalid.');
            $lineId = $line['id'] ?? null;
            if (!is_numeric($lineId) || (int) $lineId < 1) throw new \DomainException('WooCommerce line item ID is invalid.');
            $items[] = [
                'externalLineItemId' => 'wc:' . mb_substr(trim($storeId), 0, 80) . ':' . (string) (int) ($payload['id'] ?? 0) . ':' . (string) (int) $lineId,
                'name' => mb_substr(trim((string) ($line['name'] ?? 'محصول')), 0, 255),
                'sku' => mb_substr(trim((string) ($line['sku'] ?? '')), 0, 64),
                'quantity' => (float) $quantity,
                'unitPrice' => $this->toToman((float) $price, $currency, $rialToTomanFactor),
            ];
        }
        return [
            'externalOrderId' => 'wc:' . mb_substr(trim($storeId), 0, 80) . ':' . (string) (int) $id,
            'orderId' => (string) (int) $id,
            'status' => $status,
            'pipelineStageId' => $stageId,
            'name' => mb_substr('WooCommerce #' . (string) (int) $id . ($firstName || $lastName ? ' · ' . trim($firstName . ' ' . $lastName) : ''), 0, 255),
            'amount' => $this->toToman((float) $total, $currency, $rialToTomanFactor),
            'currencyCode' => 'IRT',
            'contact' => ['firstName' => mb_substr($firstName, 0, 100), 'lastName' => mb_substr($lastName, 0, 100), 'emailAddress' => mb_substr(trim((string) ($billing['email'] ?? '')), 0, 120), 'phoneNumber' => mb_substr(trim((string) ($billing['phone'] ?? '')), 0, 40)],
            'items' => $items,
        ];
    }

    public function isAbandonedOrderDelayed(string $status, string $createdAt, int $delayMinutes, ?\DateTimeImmutable $now = null): bool
    {
        if (strtolower($status) !== 'pending' || $delayMinutes < 0 || $delayMinutes > 1440) return false;
        try { $created = new \DateTimeImmutable($createdAt, new \DateTimeZone('Asia/Tehran')); }
        catch (\Throwable) { throw new \DomainException('WooCommerce order creation time is invalid.'); }
        $now ??= new \DateTimeImmutable('now', new \DateTimeZone('Asia/Tehran'));
        return $now->getTimestamp() - $created->getTimestamp() < $delayMinutes * 60;
    }

    private function toToman(float $amount, string $currency, float $factor): float
    {
        return round(in_array($currency, ['IRR'], true) ? $amount * $factor : $amount, 0, PHP_ROUND_HALF_UP);
    }
}
