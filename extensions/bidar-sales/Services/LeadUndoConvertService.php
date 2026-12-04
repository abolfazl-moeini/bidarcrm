<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/**
 * Decides whether a lead conversion can be safely undone.
 *
 * Pure decision logic (timestamps as ints) so it stays unit-testable.
 * The API action maps real entities to these arrays.
 */
final class LeadUndoConvertService
{
    public const UNDO_WINDOW_SECONDS = 600;

    public const REASON_NOT_CONVERTED = 'lead-not-converted';
    public const REASON_WINDOW_EXPIRED = 'window-expired';
    public const REASON_DEAL_PROGRESSED = 'deal-progressed';
    public const REASON_RECORD_CHANGED = 'record-changed';

    private const TOUCH_GRACE_SECONDS = 120;

    private const CLOSED_STAGES = ['Closed Won', 'Closed Lost'];

    /**
     * @param array{status: string, modifiedAt: int} $lead
     * @param array{opportunity: ?array, contact: ?array, account: ?array} $created
     * @return array{ok: bool, reason: string, delete: array{opportunity: bool, contact: bool, account: bool}}
     */
    public function plan(array $lead, array $created, int $now): array
    {
        $none = ['opportunity' => false, 'contact' => false, 'account' => false];
        if (($lead['status'] ?? '') !== 'Converted') {
            return ['ok' => false, 'reason' => self::REASON_NOT_CONVERTED, 'delete' => $none];
        }
        if ($now - (int) ($lead['modifiedAt'] ?? 0) > self::UNDO_WINDOW_SECONDS) {
            return ['ok' => false, 'reason' => self::REASON_WINDOW_EXPIRED, 'delete' => $none];
        }
        $delete = $none;
        foreach (['opportunity', 'contact', 'account'] as $kind) {
            $record = $created[$kind] ?? null;
            if ($record === null) continue;
            if ($now - (int) ($record['createdAt'] ?? 0) > self::UNDO_WINDOW_SECONDS) {
                return ['ok' => false, 'reason' => self::REASON_WINDOW_EXPIRED, 'delete' => $none];
            }
            $createdAt = (int) ($record['createdAt'] ?? 0);
            $rawModifiedAt = (int) ($record['modifiedAt'] ?? 0);
            $modifiedAt = $rawModifiedAt > 0 ? $rawModifiedAt : $createdAt;
            $modifiedById = (string) ($record['modifiedById'] ?? '');
            $createdById = (string) ($record['createdById'] ?? '');
            $touchedByOther = $modifiedById !== '' && $createdById !== '' && $modifiedById !== $createdById;
            if ($modifiedAt - $createdAt > self::TOUCH_GRACE_SECONDS || ($touchedByOther && $modifiedAt !== $createdAt)) {
                return ['ok' => false, 'reason' => self::REASON_RECORD_CHANGED, 'delete' => $none];
            }
            if ($kind === 'opportunity' && in_array((string) ($record['stage'] ?? ''), self::CLOSED_STAGES, true)) {
                return ['ok' => false, 'reason' => self::REASON_DEAL_PROGRESSED, 'delete' => $none];
            }
            $delete[$kind] = true;
        }
        return ['ok' => true, 'reason' => 'ok', 'delete' => $delete];
    }
}
