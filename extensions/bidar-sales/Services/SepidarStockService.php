<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Converts a mapped Sepidar/Dasht inventory response into a safe UI status. */
final class SepidarStockService
{
    /** @param array<string, mixed> $response @param array{skuField?: string, quantityField?: string, minimumField?: string} $mapping @return array{sku: string, quantity: float|null, minimum: float, status: string} */
    public function classify(string $requestedSku, array $response, array $mapping): array
    {
        $sku = trim($requestedSku);
        $skuField = trim((string) ($mapping['skuField'] ?? ''));
        $quantityField = trim((string) ($mapping['quantityField'] ?? ''));
        $minimumField = trim((string) ($mapping['minimumField'] ?? ''));
        if ($sku === '' || $skuField === '' || $quantityField === '') throw new \DomainException('Inventory SKU and response field mapping are required.');
        $responseSku = trim((string) ($response[$skuField] ?? ''));
        if ($responseSku !== $sku) return ['sku' => $sku, 'quantity' => null, 'minimum' => 0.0, 'status' => 'mismatch'];
        $quantity = $response[$quantityField] ?? null;
        $minimum = $minimumField === '' ? 0 : ($response[$minimumField] ?? 0);
        if (!is_numeric($quantity) || !is_finite((float) $quantity) || (float) $quantity < 0 || !is_numeric($minimum) || !is_finite((float) $minimum) || (float) $minimum < 0) throw new \DomainException('Mapped inventory quantities are invalid.');
        $quantity = (float) $quantity;
        $minimum = (float) $minimum;
        return ['sku' => $sku, 'quantity' => $quantity, 'minimum' => $minimum, 'status' => $quantity <= $minimum ? 'low' : 'available'];
    }
}
