<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use DateTimeImmutable;
use DateTimeZone;
use Morilog\Jalali\Jalalian;

class DashboardSummaryService
{
    private const LOSS_REASON_LABELS = [
        'PriceTooHigh' => 'قیمت بالا',
        'Competitor' => 'انتخاب رقیب',
        'NoBudget' => 'نبود بودجه',
        'NoResponse' => 'عدم پاسخگویی',
        'NotQualified' => 'نبود نیاز واقعی',
        'Other' => 'سایر',
    ];

    /** @param list<array<string, mixed>> $deals @return list<array<string, mixed>> */
    public function filterDealsByTeam(array $deals, ?string $teamId): array
    {
        if ($teamId === null || trim($teamId) === '') {
            return $deals;
        }

        return array_values(array_filter($deals, static function (array $deal) use ($teamId): bool {
            $teamIds = $deal['teamIds'] ?? [];
            return is_array($teamIds) && in_array($teamId, $teamIds, true);
        }));
    }

    /** @param list<array<string, mixed>> $activities @return list<array<string, mixed>> */
    public function filterActivitiesByTeam(array $activities, ?string $teamId): array
    {
        if ($teamId === null || trim($teamId) === '') return $activities;
        return array_values(array_filter($activities, static function (array $activity) use ($teamId): bool {
            $teamIds = $activity['teamIds'] ?? [];
            return is_array($teamIds) && in_array($teamId, $teamIds, true);
        }));
    }

    /**
     * @param list<array<string, mixed>> $deals
     * @param list<array<string, mixed>> $activities
     * @param list<array<string, mixed>> $stages
     * @param ?array<string, mixed> $goal
     * @return array<string, mixed>
     */
    public function calculateSummary(array $deals, array $activities, array $stages, ?array $goal = null): array
    {
        $openCount = 0;
        $openAmount = 0.0;
        $wonCount = 0;
        $wonAmount = 0.0;
        $lostCount = 0;
        $rottenCount = 0;

        $stageMetrics = [];
        $stageLookup = [];
        $stageById = [];
        foreach ($stages as $stage) {
            $stageId = (string) ($stage['id'] ?? '');
            $stageName = (string) ($stage['name'] ?? $stageId);
            $stageKey = $stageId !== '' ? $stageId : $stageName;
            $stageCode = isset($stage['code']) && is_string($stage['code']) ? $stage['code'] : '';
            $stageColor = isset($stage['color']) && is_string($stage['color']) ? $stage['color'] : null;
            $mappedStatus = isset($stage['mappedStatus']) && is_string($stage['mappedStatus']) ? $stage['mappedStatus'] : null;

            $stageMetrics[$stageKey] = [
                'stageId' => $stageId,
                'stageName' => $stageName,
                'count' => 0,
                'amount' => 0.0,
                'color' => $stageColor,
                'id' => $stageId,
                'name' => $stageName,
                'mappedStatus' => $mappedStatus,
            ];

            if ($stageId !== '') {
                $stageLookup[$stageId] = $stageKey;
                $stageById[$stageId] = $stage;
            }
            if ($stageName !== '') {
                if (!isset($stageLookup[$stageName])) {
                    $stageLookup[$stageName] = $stageKey;
                }
            }
            if ($stageCode !== '') {
                if (!isset($stageLookup[$stageCode])) {
                    $stageLookup[$stageCode] = $stageKey;
                }
            }
            $stageLookup[$stageKey] = $stageKey;
        }

        $salesCycles = [];
        $closedVelocity = ['won' => [], 'lost' => []];
        $dealsTrendMap = [];
        $salesByProductMap = [];
        $lossReasonsMap = [];
        $salesRepsMap = [];
        $leadSourcesMap = [];
        $leadSourceTimeMap = [];
        $leadSourcesMap['تعیین نشده'] = [
            'source' => 'تعیین نشده', 'label' => 'تعیین نشده', 'count' => 0, 'amount' => 0.0,
            'openCount' => 0, 'openAmount' => 0.0, 'lostCount' => 0, 'lostAmount' => 0.0,
            'wonCount' => 0, 'wonAmount' => 0.0,
        ];

        foreach ($deals as $deal) {
            $amount = (float) ($deal['amount'] ?? 0);
            $probability = $deal['probability'] ?? null;
            $stage = (string) ($deal['stage'] ?? '');
            $pipelineStageId = (string) ($deal['pipelineStageId'] ?? $deal['stageId'] ?? '');
            $isRotten = (bool) ($deal['isRotten'] ?? false);

            $stageObj = $pipelineStageId !== '' ? ($stageById[$pipelineStageId] ?? null) : null;
            $stageMappedStatus = isset($stageObj['mappedStatus']) ? (string) $stageObj['mappedStatus'] : null;

            $isWon = $this->isDealWon($deal, $stageObj, $stages);
            $isLost = $this->isDealLost($deal, $stageObj, $stages);

            if (!empty($deal['createdAt'])) {
                try {
                    $trendDate = new DateTimeImmutable((string) $deal['createdAt'], new DateTimeZone('Asia/Tehran'));
                    $trendPeriod = Jalalian::fromDateTime($trendDate)->format('Y-m');
                    if (!isset($dealsTrendMap[$trendPeriod])) $dealsTrendMap[$trendPeriod] = ['period' => $trendPeriod, 'createdCount' => 0, 'wonCount' => 0, 'lostCount' => 0, 'openCount' => 0, 'wonAmount' => 0.0, 'lostAmount' => 0.0, 'openAmount' => 0.0];
                    $dealsTrendMap[$trendPeriod]['createdCount']++;
                    if ($isWon) { $dealsTrendMap[$trendPeriod]['wonCount']++; $dealsTrendMap[$trendPeriod]['wonAmount'] += $amount; }
                    elseif ($isLost) { $dealsTrendMap[$trendPeriod]['lostCount']++; $dealsTrendMap[$trendPeriod]['lostAmount'] += $amount; }
                    else { $dealsTrendMap[$trendPeriod]['openCount']++; $dealsTrendMap[$trendPeriod]['openAmount'] += $amount; }
                } catch (\Throwable) {
                    // Keep malformed create dates out of the temporal trend.
                }
            }
            if (($isWon || $isLost) && !empty($deal['createdAt']) && !empty($deal['closeDate'])) {
                try {
                    $created = new DateTimeImmutable(substr((string) $deal['createdAt'], 0, 10), new DateTimeZone('Asia/Tehran'));
                    $closed = new DateTimeImmutable(substr((string) $deal['closeDate'], 0, 10), new DateTimeZone('Asia/Tehran'));
                    $diff = $created->diff($closed);
                    $closedVelocity[$isWon ? 'won' : 'lost'][] = $diff->invert ? 0.0 : (float) $diff->days;
                } catch (\Throwable) {
                    // Invalid dates should not affect velocity averages.
                }
            }
            if ($isWon) {
                foreach ($this->lossProductBuckets($deal, $amount) as [$productKey, $productLabel, $productAmount]) {
                    if (!isset($salesByProductMap[$productKey])) $salesByProductMap[$productKey] = ['key' => $productKey, 'label' => $productLabel, 'count' => 0, 'amount' => 0.0];
                    $salesByProductMap[$productKey]['count']++;
                    $salesByProductMap[$productKey]['amount'] += $productAmount;
                }
            }

            if ($isWon) {
                $wonCount++;
                $wonAmount += $amount;

                // avgSalesCycleDays calculation
                if (isset($deal['salesCycleDays'])) {
                    $salesCycles[] = max(0.0, (float) $deal['salesCycleDays']);
                } elseif (!empty($deal['createdAt']) && !empty($deal['closeDate'])) {
                    try {
                        $created = new DateTimeImmutable(substr((string) $deal['createdAt'], 0, 10));
                        $closed = new DateTimeImmutable(substr((string) $deal['closeDate'], 0, 10));
                        $diff = $created->diff($closed);
                        $salesCycles[] = $diff->invert ? 0.0 : (float) $diff->days;
                    } catch (\Throwable) {
                        // ignore malformed dates
                    }
                }
            } elseif ($isLost) {
                $lostCount++;

                $reason = (string) ($deal['lossReason'] ?? 'Other');
                if ($reason === '') {
                    $reason = 'Other';
                }
                $label = (string) ($deal['lossReasonLabel'] ?? self::LOSS_REASON_LABELS[$reason] ?? $reason);

                if (!isset($lossReasonsMap[$reason])) {
                    $lossReasonsMap[$reason] = [
                        'reason' => $reason,
                        'label' => $label,
                        'count' => 0,
                        'amount' => 0.0,
                    ];
                }
                $lossReasonsMap[$reason]['count']++;
                $lossReasonsMap[$reason]['amount'] += $amount;
            } else {
                $openCount++;
                $openAmount += $amount;
                if ($isRotten) {
                    $rottenCount++;
                }

                $matchedStageKey = null;
                if ($pipelineStageId !== '' && isset($stageLookup[$pipelineStageId])) {
                    $matchedStageKey = $stageLookup[$pipelineStageId];
                }
                if ($matchedStageKey === null && $stage !== '') {
                    $matchedStageKey = $stageLookup[$stage] ?? (isset($stageMetrics[$stage]) ? $stage : null);
                }
                if ($matchedStageKey === null && $stageMappedStatus !== null && isset($stageLookup[$stageMappedStatus])) {
                    $matchedStageKey = $stageLookup[$stageMappedStatus];
                }
                if ($matchedStageKey === null) {
                    $dealStageId = (string) ($deal['stageId'] ?? '');
                    $dealStageName = (string) ($deal['stageName'] ?? '');
                    if ($dealStageId !== '' && isset($stageLookup[$dealStageId])) {
                        $matchedStageKey = $stageLookup[$dealStageId];
                    } elseif ($dealStageName !== '' && isset($stageLookup[$dealStageName])) {
                        $matchedStageKey = $stageLookup[$dealStageName];
                    }
                }

                if ($matchedStageKey !== null && isset($stageMetrics[$matchedStageKey])) {
                    $stageMetrics[$matchedStageKey]['count']++;
                    $stageMetrics[$matchedStageKey]['amount'] += $amount;
                }
            }

            // topSalesReps aggregation
            $userId = (string) ($deal['assignedUserId'] ?? $deal['userId'] ?? '');
            if ($userId !== '') {
                $userName = (string) ($deal['assignedUserName'] ?? $deal['userName'] ?? $userId);
                if (!isset($salesRepsMap[$userId])) {
                    $salesRepsMap[$userId] = [
                        'userId' => $userId,
                        'userName' => $userName,
                        'wonCount' => 0,
                        'wonAmount' => 0.0,
                        'openCount' => 0,
                        'rottenCount' => 0,
                    ];
                }

                if ($isWon) {
                    $salesRepsMap[$userId]['wonCount']++;
                    $salesRepsMap[$userId]['wonAmount'] += $amount;
                } elseif (!$isLost) {
                    $salesRepsMap[$userId]['openCount']++;
                    if ($isRotten) {
                        $salesRepsMap[$userId]['rottenCount']++;
                    }
                }
            }

            // leadSourceBreakdown aggregation
            $source = (string) ($deal['source'] ?? $deal['leadSource'] ?? '');
            if ($source === '') {
                $source = 'تعیین نشده';
            }
            if (!isset($leadSourcesMap[$source])) {
                $leadSourcesMap[$source] = [
                    'source' => $source,
                    'label' => $source,
                    'count' => 0,
                    'amount' => 0.0,
                    'openCount' => 0,
                    'openAmount' => 0.0,
                    'lostCount' => 0,
                    'lostAmount' => 0.0,
                    'wonCount' => 0,
                    'wonAmount' => 0.0,
                ];
            }
            $leadSourcesMap[$source]['count']++;
            $leadSourcesMap[$source]['amount'] += $amount;
            if ($isWon) {
                $leadSourcesMap[$source]['wonCount']++;
                $leadSourcesMap[$source]['wonAmount'] += $amount;
            } elseif ($isLost) {
                $leadSourcesMap[$source]['lostCount']++;
                $leadSourcesMap[$source]['lostAmount'] += $amount;
            } else {
                $leadSourcesMap[$source]['openCount']++;
                $leadSourcesMap[$source]['openAmount'] += $amount;
            }

            if (!empty($deal['createdAt'])) {
                try {
                    $createdAt = new DateTimeImmutable((string) $deal['createdAt'], new DateTimeZone('Asia/Tehran'));
                    $period = Jalalian::fromDateTime($createdAt)->format('Y-m');
                    $timeKey = $period . "\0" . $source;
                    if (!isset($leadSourceTimeMap[$timeKey])) {
                        $leadSourceTimeMap[$timeKey] = [
                            'period' => $period,
                            'source' => $source,
                            'label' => $source,
                            'openCount' => 0,
                            'openAmount' => 0.0,
                            'lostCount' => 0,
                            'lostAmount' => 0.0,
                            'wonCount' => 0,
                            'wonAmount' => 0.0,
                        ];
                    }
                    $statusKey = $isWon ? 'won' : ($isLost ? 'lost' : 'open');
                    $leadSourceTimeMap[$timeKey][$statusKey . 'Count']++;
                    $leadSourceTimeMap[$timeKey][$statusKey . 'Amount'] += $amount;
                } catch (\Throwable) {
                    // Ignore malformed create dates in analytics buckets.
                }
            }
        }

        $overdueActivitiesCount = 0;
        $completedActivitiesCount = 0;
        $activityUsers = [];
        $activitiesByWorkingHour = [];
        $overdueStatuses = ['Not Started', 'Started', 'Planned'];
        foreach ($activities as $act) {
            $status = (string) ($act['status'] ?? '');
            if (in_array($status, $overdueStatuses, true) && !empty($act['isOverdue'])) {
                $overdueActivitiesCount++;
            }
            if (in_array($status, ['Completed', 'Held'], true)) {
                $completedActivitiesCount++;
                $userId = (string) ($act['assignedUserId'] ?? '');
                if ($userId !== '') $activityUsers[$userId] = true;
                $dateStart = (string) ($act['dateStart'] ?? '');
                if ($dateStart !== '') {
                    try {
                        $hour = (int) (new DateTimeImmutable($dateStart, new DateTimeZone('Asia/Tehran')))->format('G');
                        if ($hour >= 9 && $hour <= 23) $activitiesByWorkingHour[$hour] = ($activitiesByWorkingHour[$hour] ?? 0) + 1;
                    } catch (\Throwable) {
                        // Ignore records with malformed activity dates.
                    }
                }
            }
        }
        ksort($activitiesByWorkingHour);

        // 1. conversionRate: round((wonCount / max(1, wonCount + lostCount)) * 100, 1), 0.0 if wonCount + lostCount == 0
        $totalClosed = $wonCount + $lostCount;
        $conversionRate = $totalClosed > 0
            ? round(($wonCount / $totalClosed) * 100.0, 1)
            : 0.0;

        // 2. avgSalesCycleDays
        $avgSalesCycleDays = count($salesCycles) > 0
            ? round(array_sum($salesCycles) / count($salesCycles), 1)
            : 0.0;

        // 3. lossReasonsBreakdown: sorted descending by count
        $lossReasonsBreakdown = array_values($lossReasonsMap);
        usort($lossReasonsBreakdown, function ($a, $b) {
            return ($b['count'] <=> $a['count']) ?: ($b['amount'] <=> $a['amount']);
        });

        // 4. topSalesReps: sorted descending by wonAmount
        $topSalesReps = array_values($salesRepsMap);
        usort($topSalesReps, function ($a, $b) {
            return ($b['wonAmount'] <=> $a['wonAmount']) ?: ($b['wonCount'] <=> $a['wonCount']);
        });

        // 5. leadSourceBreakdown
        $leadSourceBreakdown = array_values($leadSourcesMap);
        usort($leadSourceBreakdown, function ($a, $b) {
            return ($b['count'] <=> $a['count']) ?: ($b['wonAmount'] <=> $a['wonAmount']);
        });
        $leadSourceTimeBreakdown = array_values($leadSourceTimeMap);
        usort($leadSourceTimeBreakdown, static fn (array $left, array $right): int => strcmp($left['period'] . $left['source'], $right['period'] . $right['source']));
        $dealsTrend = array_values($dealsTrendMap);
        usort($dealsTrend, static fn (array $left, array $right): int => strcmp($left['period'], $right['period']));
        $salesByProduct = array_values($salesByProductMap);
        usort($salesByProduct, static fn (array $left, array $right): int => ($right['amount'] <=> $left['amount']) ?: strcmp($left['label'], $right['label']));
        $velocityAverage = static fn (array $days): ?float => $days === [] ? null : round(array_sum($days) / count($days), 1);

        $lossReasonAnalysis = [];
        foreach (['time', 'reason', 'user', 'stage', 'product'] as $axis) {
            $lossReasonAnalysis[$axis] = $this->calculateLossReasonAnalysis($deals, $axis, $stages);
        }
        $lossReasonAnalysisBySource = [];
        $lossSources = [];
        foreach ($deals as $deal) {
            if (!$this->isDealLost($deal, null, $stages)) continue;
            $source = trim((string) ($deal['source'] ?? $deal['leadSource'] ?? '')) ?: 'تعیین نشده';
            $lossSources[$source] = true;
        }
        foreach (array_keys($lossSources) as $source) {
            foreach (['time', 'reason', 'user', 'stage', 'product'] as $axis) {
                $lossReasonAnalysisBySource[$source][$axis] = $this->calculateLossReasonAnalysis($deals, $axis, $stages, $source);
            }
        }

        $goalResult = null;
        if ($goal !== null) {
            $goalProgress = $this->calculateGoalProgress($goal, [
                'deals' => $deals,
                'activities' => $activities,
                'stages' => $stages,
            ]);
            $goalProgress['targetAmount'] = $goalProgress['targetValue'];
            $goalProgress['currentAmount'] = $goalProgress['currentValue'];
            $goalProgress['percent'] = $goalProgress['progressPercent'];
            $goalResult = $goalProgress;
        }

        return [
            'openCount' => $openCount,
            'openAmount' => $openAmount,
            'wonCount' => $wonCount,
            'wonAmount' => $wonAmount,
            'lostCount' => $lostCount,
            'rottenCount' => $rottenCount,
            'overdueActivitiesCount' => $overdueActivitiesCount,
            'completedActivitiesCount' => $completedActivitiesCount,
            'activeActivityUsersCount' => count($activityUsers),
            'activitiesByWorkingHour' => $activitiesByWorkingHour,
            'funnelStages' => array_values($stageMetrics),
            'conversionRate' => $conversionRate,
            'avgSalesCycleDays' => $avgSalesCycleDays,
            'lossReasonsBreakdown' => $lossReasonsBreakdown,
            'lossReasonAnalysis' => $lossReasonAnalysis,
            'lossReasonAnalysisBySource' => $lossReasonAnalysisBySource,
            'topSalesReps' => $topSalesReps,
            'leadSourceBreakdown' => $leadSourceBreakdown,
            'leadSourceTimeBreakdown' => $leadSourceTimeBreakdown,
            'dealsTrend' => $dealsTrend,
            'salesByProduct' => $salesByProduct,
            'conversionVelocity' => ['wonAverageDays' => $velocityAverage($closedVelocity['won']), 'lostAverageDays' => $velocityAverage($closedVelocity['lost']), 'wonCount' => count($closedVelocity['won']), 'lostCount' => count($closedVelocity['lost'])],
            'goal' => $goalResult,
        ];
    }

    /**
     * @param list<array<string, mixed>> $deals
     * @param list<array<string, mixed>> $stages
     * @return list<array{key: string, label: string, count: int, amount: float}>
     */
    public function calculateLossReasonAnalysis(array $deals, string $axis, array $stages = [], ?string $sourceFilter = null): array
    {
        $allowed = ['time', 'reason', 'user', 'stage', 'product'];
        if (!in_array($axis, $allowed, true)) throw new \InvalidArgumentException('Unsupported loss analysis axis.');
        $rows = [];
        foreach ($deals as $deal) {
            if (!$this->isDealLost($deal, null, $stages)) continue;
            $source = trim((string) ($deal['source'] ?? $deal['leadSource'] ?? '')) ?: 'تعیین نشده';
            if ($sourceFilter !== null && $source !== $sourceFilter) continue;
            $amount = (float) ($deal['amount'] ?? 0);
            $buckets = match ($axis) {
                'time' => $this->lossTimeBucket($deal),
                'reason' => [[
                    (string) ($deal['lossReason'] ?? 'Other') ?: 'Other',
                    (string) ($deal['lossReasonLabel'] ?? self::LOSS_REASON_LABELS[(string) ($deal['lossReason'] ?? 'Other')] ?? 'سایر'),
                    $amount,
                ]],
                'user' => [[(string) ($deal['assignedUserId'] ?? 'unassigned') ?: 'unassigned', (string) ($deal['assignedUserName'] ?? 'بدون مسئول') ?: 'بدون مسئول', $amount]],
                'stage' => [[(string) ($deal['pipelineStageId'] ?? $deal['stageId'] ?? $deal['stage'] ?? 'unknown'), (string) ($deal['stageName'] ?? $deal['stage'] ?? 'بدون مرحله'), $amount]],
                'product' => $this->lossProductBuckets($deal, $amount),
            };
            foreach ($buckets as [$key, $label, $bucketAmount]) {
                if (!isset($rows[$key])) $rows[$key] = ['key' => $key, 'label' => $label, 'count' => 0, 'amount' => 0.0];
                $rows[$key]['count']++;
                $rows[$key]['amount'] += $bucketAmount;
            }
        }
        $result = array_values($rows);
        usort($result, static fn (array $a, array $b): int => ($b['count'] <=> $a['count']) ?: strcmp($a['label'], $b['label']));
        return $result;
    }

    /** @param array<string, mixed> $deal @return list<array{string, string, float}> */
    private function lossTimeBucket(array $deal): array
    {
        $createdAt = (string) ($deal['createdAt'] ?? '');
        if ($createdAt === '') return [['unknown', 'بدون تاریخ', (float) ($deal['amount'] ?? 0)]];
        try {
            $month = Jalalian::fromDateTime(new DateTimeImmutable($createdAt, new DateTimeZone('Asia/Tehran')))->format('Y-m');
            return [[$month, $month, (float) ($deal['amount'] ?? 0)]];
        } catch (\Throwable) {
            return [['unknown', 'بدون تاریخ', (float) ($deal['amount'] ?? 0)]];
        }
    }

    /** @param array<string, mixed> $deal @return list<array{string, string, float}> */
    private function lossProductBuckets(array $deal, float $amount): array
    {
        $names = $deal['productNames'] ?? [];
        if (!is_array($names)) $names = [];
        $names = array_values(array_unique(array_filter(array_map(static fn ($name): string => is_scalar($name) ? trim((string) $name) : '', $names))));
        if ($names === []) return [['unassigned', 'بدون محصول', $amount]];
        $productAmounts = $deal['productAmounts'] ?? [];
        $allocated = 0.0;
        $result = [];
        foreach ($names as $index => $name) {
            $productAmount = is_array($productAmounts) && isset($productAmounts[$name])
                ? max(0.0, (float) $productAmounts[$name])
                : ($index === count($names) - 1 ? $amount - $allocated : $amount / count($names));
            $allocated += $productAmount;
            $result[] = [$name, $name, $productAmount];
        }
        return $result;
    }

    /**
     * Calculate progress for a sales goal.
     *
     * @param array<string, mixed> $goal
     * @param ?array<string, mixed> $filters
     * @return array<string, mixed>
     */
    public function calculateGoalProgress(array $goal, ?array $filters = null): array
    {
        $targetValue = (float) ($goal['targetValue'] ?? 0.0);
        $metricType = (string) ($goal['metricType'] ?? 'wonAmount');
        $scopeType = (string) ($goal['scopeType'] ?? 'all');
        $assignedUserId = isset($goal['assignedUserId']) ? (string) $goal['assignedUserId'] : null;
        $teamId = isset($goal['teamId']) ? (string) $goal['teamId'] : null;
        $dateStart = isset($goal['dateStart']) && $goal['dateStart'] !== ''
            ? (string) $goal['dateStart']
            : (isset($goal['startDate']) && $goal['startDate'] !== '' ? (string) $goal['startDate'] : null);
        $dateEnd = isset($goal['dateEnd']) && $goal['dateEnd'] !== ''
            ? (string) $goal['dateEnd']
            : (isset($goal['endDate']) && $goal['endDate'] !== '' ? (string) $goal['endDate'] : null);

        if (isset($filters['currentValue'])) {
            $currentValue = (float) $filters['currentValue'];
        } else {
            $currentValue = 0.0;
            $deals = $filters['deals'] ?? (isset($filters[0]) && is_array($filters[0]) ? $filters : []);
            $activities = $filters['activities'] ?? [];

            if ($metricType === 'activitiesHeld') {
                foreach ($activities as $act) {
                    if (($act['status'] ?? '') === 'Held') {
                        if ($scopeType === 'user' && $assignedUserId !== null) {
                            $actUserId = (string) ($act['assignedUserId'] ?? $act['userId'] ?? '');
                            if ($actUserId !== $assignedUserId) {
                                continue;
                            }
                        } elseif ($scopeType === 'team' && $teamId !== null) {
                            $actTeamIds = is_array($act['teamIds'] ?? null) ? $act['teamIds'] : [];
                            if (($act['teamId'] ?? null) !== $teamId && !in_array($teamId, $actTeamIds, true)) {
                                continue;
                            }
                        }

                        if ($dateStart !== null || $dateEnd !== null) {
                            $date = !empty($act['dateStart']) ? (string) $act['dateStart'] : (string) ($act['createdAt'] ?? '');
                            if ($date === '') {
                                continue;
                            }
                            $checkDate = substr($date, 0, 10);
                            if ($dateStart !== null && $checkDate < substr($dateStart, 0, 10)) {
                                continue;
                            }
                            if ($dateEnd !== null && $checkDate > substr($dateEnd, 0, 10)) {
                                continue;
                            }
                        }

                        $currentValue += 1.0;
                    }
                }
            } else {
                $goalStages = $filters['stages'] ?? [];
                foreach ($deals as $deal) {
                    if ($scopeType === 'user' && $assignedUserId !== null) {
                        $dealUserId = (string) ($deal['assignedUserId'] ?? $deal['userId'] ?? '');
                        if ($dealUserId !== $assignedUserId) {
                            continue;
                        }
                    } elseif ($scopeType === 'team' && $teamId !== null) {
                        $dealTeamIds = is_array($deal['teamIds'] ?? null) ? $deal['teamIds'] : [];
                        if (($deal['teamId'] ?? null) !== $teamId && !in_array($teamId, $dealTeamIds, true)) {
                            continue;
                        }
                    }

                    if ($dateStart !== null || $dateEnd !== null) {
                        $date = $metricType === 'dealsCreated'
                            ? (string) ($deal['createdAt'] ?? '')
                            : (!empty($deal['closeDate']) ? (string) $deal['closeDate'] : (string) ($deal['createdAt'] ?? ''));
                        if ($date === '') {
                            continue;
                        }
                        $checkDate = substr($date, 0, 10);
                        if ($dateStart !== null && $checkDate < substr($dateStart, 0, 10)) {
                            continue;
                        }
                        if ($dateEnd !== null && $checkDate > substr($dateEnd, 0, 10)) {
                            continue;
                        }
                    }

                    $isDealWon = $this->isDealWon($deal, null, $goalStages);

                    if ($metricType === 'wonAmount') {
                        if ($isDealWon) {
                            $currentValue += (float) ($deal['amount'] ?? 0.0);
                        }
                    } elseif ($metricType === 'wonCount') {
                        if ($isDealWon) {
                            $currentValue += 1.0;
                        }
                    } elseif ($metricType === 'dealsCreated') {
                        $currentValue += 1.0;
                    }
                }
            }
        }

        $progressPercent = $targetValue > 0.0
            ? round(($currentValue / $targetValue) * 100.0, 1)
            : 0.0;

        return [
            'id' => $goal['id'] ?? null,
            'name' => $goal['name'] ?? '',
            'metricType' => $metricType,
            'scopeType' => $scopeType,
            'targetValue' => $targetValue,
            'currentValue' => $currentValue,
            'progressPercent' => $progressPercent,
        ];
    }

    /**
     * Determines whether a deal is considered "Closed Won".
     *
     * @param array<string, mixed> $deal
     * @param ?array<string, mixed> $stageObj
     * @param list<array<string, mixed>> $stages
     * @return bool
     */
    private const OPEN_STANDARD_STAGES = [
        'Prospecting',
        'Qualification',
        'Needs Analysis',
        'Value Proposition',
        'Id. Decision Makers',
        'Perception Analysis',
        'Proposal',
        'Proposal/Price Quote',
        'Negotiation',
        'Negotiation/Review',
    ];

    public function isDealWon(array $deal, ?array $stageObj = null, array $stages = []): bool
    {
        $probability = $deal['probability'] ?? $deal['stageProbability'] ?? null;
        $stage = (string) ($deal['stage'] ?? '');
        $stageMappedStatus = isset($stageObj['mappedStatus']) ? (string) $stageObj['mappedStatus'] : null;

        if ($stageMappedStatus === null && !empty($stages)) {
            $pipelineStageId = (string) ($deal['pipelineStageId'] ?? $deal['stageId'] ?? '');
            foreach ($stages as $st) {
                $stId = (string) ($st['id'] ?? '');
                $stName = (string) ($st['name'] ?? '');
                if (($pipelineStageId !== '' && $stId === $pipelineStageId) || ($stage !== '' && $stName === $stage)) {
                    $stageMappedStatus = isset($st['mappedStatus']) ? (string) $st['mappedStatus'] : null;
                    break;
                }
            }
        }
        if ($stageMappedStatus === null && isset($deal['mappedStatus'])) {
            $stageMappedStatus = (string) $deal['mappedStatus'];
        }

        if ($stage === 'Closed Won' || $stageMappedStatus === 'Closed Won') {
            return true;
        }

        $isExplicitOpen = ($stageMappedStatus !== null && $stageMappedStatus !== '' && $stageMappedStatus !== 'Closed Won')
            || in_array($stage, self::OPEN_STANDARD_STAGES, true);

        $is100 = ($probability === 100 || $probability === '100' || (is_numeric($probability) && (int) $probability === 100));
        if ($is100 && !$isExplicitOpen && $stage !== 'Closed Lost' && $stageMappedStatus !== 'Closed Lost') {
            return true;
        }

        if (($deal['stageProbability'] ?? null) === 'Closed Won' || ($deal['probability'] ?? null) === 'Closed Won') {
            return true;
        }

        return false;
    }

    /**
     * Determines whether a deal is considered "Closed Lost".
     *
     * @param array<string, mixed> $deal
     * @param ?array<string, mixed> $stageObj
     * @param list<array<string, mixed>> $stages
     * @return bool
     */
    public function isDealLost(array $deal, ?array $stageObj = null, array $stages = []): bool
    {
        if ($this->isDealWon($deal, $stageObj, $stages)) {
            return false;
        }

        $stage = (string) ($deal['stage'] ?? '');
        $stageMappedStatus = isset($stageObj['mappedStatus']) ? (string) $stageObj['mappedStatus'] : null;

        if ($stageMappedStatus === null && !empty($stages)) {
            $pipelineStageId = (string) ($deal['pipelineStageId'] ?? $deal['stageId'] ?? '');
            foreach ($stages as $st) {
                $stId = (string) ($st['id'] ?? '');
                $stName = (string) ($st['name'] ?? '');
                if (($pipelineStageId !== '' && $stId === $pipelineStageId) || ($stage !== '' && $stName === $stage)) {
                    $stageMappedStatus = isset($st['mappedStatus']) ? (string) $st['mappedStatus'] : null;
                    break;
                }
            }
        }
        if ($stageMappedStatus === null && isset($deal['mappedStatus'])) {
            $stageMappedStatus = (string) $deal['mappedStatus'];
        }

        if ($stage === 'Closed Lost' || $stageMappedStatus === 'Closed Lost') {
            return true;
        }

        if (($deal['stageProbability'] ?? null) === 'Closed Lost' || ($deal['probability'] ?? null) === 'Closed Lost') {
            return true;
        }

        return false;
    }
}
