<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Services;

final class ExportIdSelection
{
    /** @return list<string>|null Null means export every readable record. */
    public function parse(mixed $input): ?array
    {
        if ($input === null) return null;
        if (!is_string($input) || trim($input) === '') throw new \DomainException('Selected export IDs are invalid.');
        $raw = explode(',', $input);
        if (count($raw) > 500) throw new \DomainException('At most 500 records can be exported at once.');
        $ids = array_map('trim', $raw);
        foreach ($ids as $id) if (preg_match('/^[A-Za-z0-9_-]{1,36}$/', $id) !== 1) throw new \DomainException('Selected export IDs are invalid.');
        if (count(array_unique($ids)) !== count($ids)) throw new \DomainException('Selected export IDs must be unique.');
        return $ids;
    }
}
