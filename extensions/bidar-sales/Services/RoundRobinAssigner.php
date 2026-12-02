<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Chooses the next configured representative after the last assignment pointer. */
final class RoundRobinAssigner
{
    /** @param list<string> $userIds */
    public function next(array $userIds, ?string $lastAssignedUserId): ?string
    {
        $userIds = array_values(array_unique(array_filter(array_map('trim', $userIds), static fn (string $id): bool => $id !== '')));
        if ($userIds === []) return null;
        $index = array_search($lastAssignedUserId, $userIds, true);
        return $userIds[$index === false ? 0 : ($index + 1) % count($userIds)];
    }
}
