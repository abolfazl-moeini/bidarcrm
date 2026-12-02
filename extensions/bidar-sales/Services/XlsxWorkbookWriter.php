<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Writes a minimal OOXML workbook without a third-party spreadsheet dependency. */
final class XlsxWorkbookWriter
{
    /** @param array<string, list<list<mixed>>> $sheets */
    public function write(string $path, array $sheets): void
    {
        if (!class_exists(\ZipArchive::class)) throw new \RuntimeException('XLSX export is unavailable.');
        if ($sheets === [] || count($sheets) > 20) throw new \InvalidArgumentException('An XLSX workbook needs between one and 20 sheets.');
        $names = [];
        foreach ($sheets as $name => $rows) {
            if (!is_string($name) || trim($name) === '' || mb_strlen($name) > 31 || preg_match('/[\\[\\]:*?\\/\\\\]/u', $name) === 1 || in_array(mb_strtolower($name), $names, true)) {
                throw new \InvalidArgumentException('XLSX sheet names must be unique, valid, and at most 31 characters.');
            }
            if (count($rows) > 5001) throw new \InvalidArgumentException('XLSX sheet row limit exceeded.');
            foreach ($rows as $row) if (!is_array($row) || count($row) > 100) throw new \InvalidArgumentException('XLSX sheet column limit exceeded.');
            $names[] = mb_strtolower($name);
        }

        $zip = new \ZipArchive();
        if ($zip->open($path, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) throw new \RuntimeException('Could not create XLSX export.');
        $entries = [
            '[Content_Types].xml' => $this->contentTypes(count($sheets)),
            '_rels/.rels' => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
            'xl/workbook.xml' => $this->workbook(array_keys($sheets)),
            'xl/_rels/workbook.xml.rels' => $this->workbookRelationships(count($sheets)),
            'xl/styles.xml' => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Aptos"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="1"><xf xfId="0"/></cellXfs></styleSheet>',
        ];
        $index = 1;
        foreach ($sheets as $name => $rows) $entries['xl/worksheets/sheet' . $index++ . '.xml'] = $this->worksheet($rows);
        foreach ($entries as $entry => $content) {
            if (!$zip->addFromString($entry, $content)) { $zip->close(); throw new \RuntimeException('Could not write XLSX workbook data.'); }
        }
        if (!$zip->close()) throw new \RuntimeException('Could not finalize XLSX workbook.');
    }

    /** @param list<string> $names */
    private function workbook(array $names): string
    {
        $sheets = '';
        foreach ($names as $i => $name) $sheets .= '<sheet name="' . $this->escape($name) . '" sheetId="' . ($i + 1) . '" r:id="rId' . ($i + 1) . '"/>';
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' . $sheets . '</sheets></workbook>';
    }

    private function contentTypes(int $count): string
    {
        $overrides = '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
        for ($i = 1; $i <= $count; $i++) $overrides .= '<Override PartName="/xl/worksheets/sheet' . $i . '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' . $overrides . '</Types>';
    }

    private function workbookRelationships(int $count): string
    {
        $relations = '';
        for ($i = 1; $i <= $count; $i++) $relations .= '<Relationship Id="rId' . $i . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' . $i . '.xml"/>';
        $relations .= '<Relationship Id="rId' . ($count + 1) . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' . $relations . '</Relationships>';
    }

    /** @param list<list<mixed>> $rows */
    private function worksheet(array $rows): string
    {
        $xmlRows = '';
        foreach ($rows as $rowIndex => $row) {
            $cells = '';
            foreach (array_values($row) as $columnIndex => $value) {
                $address = $this->column($columnIndex + 1) . ($rowIndex + 1);
                if (is_int($value) || (is_float($value) && is_finite($value))) $cells .= '<c r="' . $address . '"><v>' . $value . '</v></c>';
                else $cells .= '<c r="' . $address . '" t="inlineStr"><is><t xml:space="preserve">' . $this->escape((string) ($value ?? '')) . '</t></is></c>';
            }
            $xmlRows .= '<row r="' . ($rowIndex + 1) . '">' . $cells . '</row>';
        }
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' . $xmlRows . '</sheetData></worksheet>';
    }

    private function column(int $number): string
    {
        $result = '';
        while ($number > 0) { $number--; $result = chr(65 + ($number % 26)) . $result; $number = intdiv($number, 26); }
        return $result;
    }

    private function escape(string $value): string
    {
        $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', $value) ?? $value;
        return htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }
}
