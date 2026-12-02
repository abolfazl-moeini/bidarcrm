<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Services;

final class SmsInboundRuleService
{
    /**
     * Returns the first active, non-empty keyword rule reply matching an inbound message.
     * Matching is a case-insensitive substring check by default; rules may opt into exact matching.
     *
     * @param list<array<string, mixed>> $rules
     */
    public function findReply(string $message, array $rules): ?string
    {
        $rule = $this->findMatchingRule($message, $rules);
        $reply = trim((string) ($rule['replyText'] ?? ''));
        return $reply !== '' ? $reply : null;
    }

    /** @param list<array<string, mixed>> $rules @return ?array<string, mixed> */
    public function findMatchingRule(string $message, array $rules): ?array
    {
        $message = trim($message);
        if ($message === '') {
            return null;
        }

        $foldedMessage = mb_strtolower($message, 'UTF-8');
        foreach ($rules as $rule) {
            if (($rule['isActive'] ?? true) !== true) {
                continue;
            }

            $keyword = trim((string) ($rule['keyword'] ?? ''));
            $reply = trim((string) ($rule['replyText'] ?? ''));
            if ($keyword === '' || ($reply === '' && ($rule['addSender'] ?? false) !== true)) {
                continue;
            }

            $foldedKeyword = mb_strtolower($keyword, 'UTF-8');
            $matches = ($rule['matchType'] ?? 'contains') === 'exact'
                ? $foldedMessage === $foldedKeyword
                : mb_strpos($foldedMessage, $foldedKeyword, 0, 'UTF-8') !== false;

            if ($matches) {
                return $rule;
            }
        }

        return null;
    }
}
