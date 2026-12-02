<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Reads bounded previews from XLSX workbooks without trusting worksheet paths or XML entities. */
final class SpreadsheetPreviewParser
{
    private const string MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    private const string OFFICE_REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    private const string PACKAGE_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
    private const int MAX_ROWS = 5000;
    private const int MAX_COLUMNS = 200;
    private const int MAX_SHEETS = 50;

    /** @return list<array{name: string, rowCount: int}> */
    public function listSheets(string $path): array
    {
        [$workbook, $relationships, $zip] = $this->openWorkbook($path);
        try {
            $sheetNodes = $workbook->xpath('//x:sheets/x:sheet') ?: [];
            if (count($sheetNodes) > self::MAX_SHEETS) throw new \DomainException('A workbook may contain at most 50 worksheets.');
            $relNodes = $relationships->xpath('//p:Relationship') ?: [];
            $targets = [];
            foreach ($relNodes as $relation) {
                $attributes = $relation->attributes();
                $targets[(string) ($attributes['Id'] ?? '')] = (string) ($attributes['Target'] ?? '');
            }
            $result = [];
            foreach ($sheetNodes as $sheet) {
                $attributes = $sheet->attributes();
                $relAttributes = $sheet->attributes(self::OFFICE_REL_NS);
                $relationId = (string) ($relAttributes['id'] ?? '');
                $target = $targets[$relationId] ?? '';
                $entry = $this->normalizeWorksheetTarget($target);
                if ($entry === null || $zip->locateName($entry) === false) continue;
                $name = (string) ($attributes['name'] ?? '');
                $result[] = ['name' => $name, 'rowCount' => count($this->readWorksheet($zip, $entry))];
            }
            return $result;
        } finally {
            $zip->close();
        }
    }

    /** @return list<list<string>> */
    public function readSheet(string $path, int $sheetIndex): array
    {
        [$workbook, $relationships, $zip] = $this->openWorkbook($path);
        try {
            $sheetNodes = $workbook->xpath('//x:sheets/x:sheet') ?: [];
            $relNodes = $relationships->xpath('//p:Relationship') ?: [];
            if (!isset($sheetNodes[$sheetIndex])) throw new \DomainException('Worksheet index is out of range.');
            $targets = [];
            foreach ($relNodes as $relation) {
                $attributes = $relation->attributes();
                $targets[(string) ($attributes['Id'] ?? '')] = (string) ($attributes['Target'] ?? '');
            }
            $relAttributes = $sheetNodes[$sheetIndex]->attributes(self::OFFICE_REL_NS);
            $target = $targets[(string) ($relAttributes['id'] ?? '')] ?? '';
            $entry = $this->normalizeWorksheetTarget($target);
            if ($entry === null || $zip->locateName($entry) === false) throw new \DomainException('Worksheet is missing from this workbook.');
            return $this->readWorksheet($zip, $entry);
        } finally {
            $zip->close();
        }
    }

    /** @return array{0: \SimpleXMLElement, 1: \SimpleXMLElement, 2: \ZipArchive} */
    private function openWorkbook(string $path): array
    {
        $zip = new \ZipArchive();
        if ($zip->open($path, \ZipArchive::RDONLY) !== true) throw new \DomainException('The selected file is not a valid XLSX workbook.');
        try {
            $workbookXml = $this->readZipEntry($zip, 'xl/workbook.xml', 1_048_576);
            $relationsXml = $this->readZipEntry($zip, 'xl/_rels/workbook.xml.rels', 2_097_152);
            if (!is_string($workbookXml) || !is_string($relationsXml)) throw new \DomainException('The selected file is missing workbook metadata.');
            $workbook = $this->parseXml($workbookXml);
            $relationships = $this->parseXml($relationsXml);
            $workbook->registerXPathNamespace('x', self::MAIN_NS);
            $workbook->registerXPathNamespace('r', self::OFFICE_REL_NS);
            $relationships->registerXPathNamespace('p', self::PACKAGE_REL_NS);
            return [$workbook, $relationships, $zip];
        } catch (\Throwable $exception) {
            $zip->close();
            throw $exception;
        }
    }

    private function parseXml(string $xml): \SimpleXMLElement
    {
        $parsed = simplexml_load_string($xml, \SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOBLANKS);
        if (!$parsed instanceof \SimpleXMLElement) throw new \DomainException('The XLSX workbook contains invalid XML.');
        return $parsed;
    }

    private function normalizeWorksheetTarget(string $target): ?string
    {
        $target = ltrim(str_replace('\\', '/', $target), '/');
        if ($target === '' || str_contains($target, '..')) return null;
        return str_starts_with($target, 'xl/') ? $target : 'xl/' . $target;
    }

    /** @return list<list<string>> */
    private function readWorksheet(\ZipArchive $zip, string $entry): array
    {
        $xml = $this->readZipEntry($zip, $entry, 5_242_880);
        if (!is_string($xml)) throw new \DomainException('Worksheet data could not be read.');
        $worksheet = $this->parseXml($xml);
        $worksheet->registerXPathNamespace('x', self::MAIN_NS);
        $sharedStrings = $this->readSharedStrings($zip);
        $rows = [];
        foreach ($worksheet->xpath('//x:sheetData/x:row') ?: [] as $rowNode) {
            $rowNode->registerXPathNamespace('x', self::MAIN_NS);
            if (count($rows) >= self::MAX_ROWS) throw new \DomainException('A worksheet may contain at most 5000 preview rows.');
            $row = [];
            foreach ($rowNode->xpath('./x:c') ?: [] as $cell) {
                $cell->registerXPathNamespace('x', self::MAIN_NS);
                $attributes = $cell->attributes();
                $column = $this->columnIndex((string) ($attributes['r'] ?? ''));
                if ($column >= self::MAX_COLUMNS) throw new \DomainException('A worksheet may contain at most 200 columns.');
                $type = (string) ($attributes['t'] ?? '');
                $value = '';
                if ($type === 'inlineStr') {
                    $textNodes = $cell->xpath('./x:is//x:t') ?: [];
                    $value = implode('', array_map(static fn (\SimpleXMLElement $node): string => (string) $node, $textNodes));
                } else {
                    $valueNode = $cell->xpath('./x:v');
                    $raw = isset($valueNode[0]) ? (string) $valueNode[0] : '';
                    $value = $type === 's' ? ($sharedStrings[(int) $raw] ?? '') : $raw;
                }
                $row[$column] = trim($value);
            }
            if ($row !== []) {
                $width = max(array_keys($row)) + 1;
                if ($width > self::MAX_COLUMNS) throw new \DomainException('A worksheet may contain at most 200 columns.');
                $rows[] = array_replace(array_fill(0, $width, ''), $row);
            }
        }
        return $rows;
    }

    /** @return list<string> */
    private function readSharedStrings(\ZipArchive $zip): array
    {
        $xml = $this->readZipEntry($zip, 'xl/sharedStrings.xml', 5_242_880, false);
        if (!is_string($xml)) return [];
        $strings = $this->parseXml($xml);
        $strings->registerXPathNamespace('x', self::MAIN_NS);
        $result = [];
        foreach ($strings->xpath('//x:si') ?: [] as $item) {
            $item->registerXPathNamespace('x', self::MAIN_NS);
            $textNodes = $item->xpath('.//x:t') ?: [];
            $result[] = implode('', array_map(static fn (\SimpleXMLElement $node): string => (string) $node, $textNodes));
        }
        return $result;
    }

    private function columnIndex(string $cellReference): int
    {
        if (preg_match('/^([A-Z]+)/i', $cellReference, $matches) !== 1) throw new \DomainException('A worksheet cell has an invalid reference.');
        $index = 0;
        foreach (str_split(strtoupper($matches[1])) as $letter) $index = $index * 26 + ord($letter) - 64;
        return $index - 1;
    }

    private function readZipEntry(\ZipArchive $zip, string $name, int $maximumBytes, bool $required = true): ?string
    {
        $stat = $zip->statName($name, \ZipArchive::FL_UNCHANGED);
        if (!is_array($stat)) {
            if ($required) throw new \DomainException('The XLSX workbook is missing ' . basename($name) . '.');
            return null;
        }
        if ((int) ($stat['size'] ?? 0) > $maximumBytes) throw new \DomainException('A compressed workbook component is too large to preview.');
        $contents = $zip->getFromName($name);
        if (!is_string($contents)) throw new \DomainException('A workbook component could not be read.');
        return $contents;
    }
}
