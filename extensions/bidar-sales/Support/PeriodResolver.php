<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Support;

use DateTimeImmutable;
use DateTimeZone;
use Espo\Modules\BidarIran\Support\JalaliHelper;
use Morilog\Jalali\Jalalian;

class PeriodResolver
{
    /**
     * Resolve date range from jalali period.
     *
     * @return array{dateFrom: ?string, dateTo: ?string}
     */
    public function resolve(?string $period, ?DateTimeImmutable $now = null, bool $toUtc = false): array
    {
        if (empty($period)) {
            return ['dateFrom' => null, 'dateTo' => null];
        }

        try {
            $tz = new DateTimeZone('Asia/Tehran');
            $nowTehran = $now !== null ? $now->setTimezone($tz) : new DateTimeImmutable('now', $tz);
            $jNow = Jalalian::fromDateTime($nowTehran);

            $range = match ($period) {
                'current_month' => JalaliHelper::getJalaliMonthRange($jNow->getYear(), $jNow->getMonth()),
                'last_month' => (function () use ($jNow): array {
                    $lastYear = $jNow->getYear();
                    $lastMonth = $jNow->getMonth() - 1;
                    if ($lastMonth < 1) {
                        $lastMonth = 12;
                        $lastYear--;
                    }
                    return JalaliHelper::getJalaliMonthRange($lastYear, $lastMonth);
                })(),
                'current_quarter' => JalaliHelper::getJalaliQuarterRange((int) ceil($jNow->getMonth() / 3), $jNow->getYear()),
                'current_year' => (function () use ($jNow): array {
                    $start = JalaliHelper::getJalaliMonthRange($jNow->getYear(), 1);
                    $end = JalaliHelper::getJalaliMonthRange($jNow->getYear(), 12);
                    return ['start' => $start['start'], 'end' => $end['end']];
                })(),
                default => null,
            };

            if ($range === null) {
                return ['dateFrom' => null, 'dateTo' => null];
            }

            $start = $range['start'];
            $end = $range['end'];

            if ($toUtc) {
                $utcTz = new DateTimeZone('UTC');
                $start = (new DateTimeImmutable($start, $tz))->setTimezone($utcTz)->format('Y-m-d H:i:s');
                $end = (new DateTimeImmutable($end, $tz))->setTimezone($utcTz)->format('Y-m-d H:i:s');
            }

            return ['dateFrom' => $start, 'dateTo' => $end];
        } catch (\Throwable) {
            return ['dateFrom' => null, 'dateTo' => null];
        }
    }
}
