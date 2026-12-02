<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

final class InvoiceNumberAllocator
{
    /** @param list<int> $releasedNumbers @return array{number: int, numberLabel: string, nextNumber: int, releasedNumbers: list<int>} */
    public function allocate(int $nextNumber, string $prefix, int $padding = 0, array $releasedNumbers = []): array
    {
        if ($nextNumber < 1 || $padding < 0 || $padding > 12 || strlen($prefix) > 20) {
            throw new \InvalidArgumentException('Invalid invoice numbering settings.');
        }
        $releasedNumbers = $this->normalizedQueue($releasedNumbers, $nextNumber);
        $number = $releasedNumbers[0] ?? $nextNumber;
        if ($releasedNumbers) array_shift($releasedNumbers);
        return [
            'number' => $number,
            'numberLabel' => $prefix . str_pad((string) $number, $padding, '0', STR_PAD_LEFT),
            'nextNumber' => $number === $nextNumber ? $nextNumber + 1 : $nextNumber,
            'releasedNumbers' => $releasedNumbers,
        ];
    }

    /** @param list<int> $releasedNumbers @return array{nextNumber: int, releasedNumbers: list<int>} */
    public function release(int $number, int $nextNumber, array $releasedNumbers): array
    {
        if ($number < 1 || $number >= $nextNumber) throw new \InvalidArgumentException('Invoice number is not allocated.');
        $queue = $this->normalizedQueue($releasedNumbers, $nextNumber);
        if (!in_array($number, $queue, true)) $queue[] = $number;
        sort($queue, SORT_NUMERIC);
        return ['nextNumber' => $nextNumber, 'releasedNumbers' => $queue];
    }

    /** @param list<int> $numbers @return list<int> */
    private function normalizedQueue(array $numbers, int $nextNumber): array
    {
        $queue = [];
        foreach ($numbers as $number) {
            if (!is_int($number) || $number < 1 || $number >= $nextNumber) throw new \InvalidArgumentException('Invalid released invoice number.');
            if (!in_array($number, $queue, true)) $queue[] = $number;
        }
        sort($queue, SORT_NUMERIC);
        return $queue;
    }
}
