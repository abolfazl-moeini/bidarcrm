<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use DateTimeImmutable;
use InvalidArgumentException;

final class InstallmentScheduleBuilder
{
    /** @return list<array{number:int, amount:int, dueDate:string}> */
    public function build(int $total, int $count, int $intervalDays, DateTimeImmutable $firstDueDate): array
    {
        if ($total < 1) {
            throw new InvalidArgumentException('Installment total must be positive.');
        }
        if ($count < 1 || $count > 120) {
            throw new InvalidArgumentException('Installment count must be between 1 and 120.');
        }
        if ($count > $total) {
            throw new InvalidArgumentException('Each installment must have a positive amount.');
        }
        if ($intervalDays < 1 || $intervalDays > 365) {
            throw new InvalidArgumentException('Installment interval must be between 1 and 365 days.');
        }

        $baseAmount = intdiv($total, $count);
        $remainder = $total % $count;
        $schedule = [];
        for ($index = 0; $index < $count; $index++) {
            $schedule[] = [
                'number' => $index + 1,
                'amount' => $baseAmount + ($index < $remainder ? 1 : 0),
                'dueDate' => $firstDueDate->modify('+' . ($index * $intervalDays) . ' days')->format('Y-m-d'),
            ];
        }
        return $schedule;
    }
}
