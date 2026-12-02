<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\SpreadsheetPreviewParser;
use Psr\Http\Message\UploadedFileInterface;

final class PostImportPreview implements Action
{
    public const int MAX_UPLOAD_BYTES = 10_485_760;

    public function __construct(
        private ?Acl $acl = null,
        private ?User $user = null,
        private ?SpreadsheetPreviewParser $parser = null,
    ) {}

    public function process(Request $request): Response
    {
        if ($this->acl === null || $this->user === null || $this->user->isSystem()) throw new Forbidden('Authentication is required.');
        if (!$this->acl->checkScope('Contact', 'create') || (method_exists($this->acl, 'getPermissionLevel') && $this->acl->getPermissionLevel('importPermission') === 'no')) {
            throw new Forbidden('Access denied to import files.');
        }
        $files = $request->toPsr7()->getUploadedFiles();
        $file = $files['file'] ?? null;
        if (!$file instanceof UploadedFileInterface || $file->getError() !== UPLOAD_ERR_OK) throw new BadRequest('A readable XLSX workbook is required.');
        $filename = strtolower((string) $file->getClientFilename());
        if (!str_ends_with($filename, '.xlsx')) throw new BadRequest('Only XLSX workbooks are accepted by this preview endpoint.');
        $size = $file->getSize();
        if ($size === null || $size < 1 || $size > self::MAX_UPLOAD_BYTES) throw new BadRequest('Workbook size must be between 1 byte and 10 MB.');

        $temporaryPath = tempnam(sys_get_temp_dir(), 'bidar-import-');
        if ($temporaryPath === false) throw new BadRequest('A temporary upload could not be created.');
        try {
            $stream = $file->getStream();
            if ($stream->isSeekable()) $stream->rewind();
            $contents = $stream->getContents();
            if (strlen($contents) !== $size) throw new BadRequest('The uploaded workbook is incomplete.');
            if (file_put_contents($temporaryPath, $contents, LOCK_EX) !== $size) throw new BadRequest('The uploaded workbook could not be saved for preview.');

            $parser = $this->parser ?? new SpreadsheetPreviewParser();
            $sheets = $parser->listSheets($temporaryPath);
            if ($sheets === []) throw new BadRequest('The workbook does not contain readable worksheets.');
            $data = (array) $request->getParsedBody();
            $sheetIndex = isset($data['sheetIndex']) ? filter_var($data['sheetIndex'], FILTER_VALIDATE_INT) : 0;
            if ($sheetIndex === false || $sheetIndex < 0 || !isset($sheets[$sheetIndex])) throw new BadRequest('Worksheet selection is invalid.');
            return ResponseComposer::json([
                'sheets' => $sheets,
                'selectedSheetIndex' => $sheetIndex,
                'rows' => $parser->readSheet($temporaryPath, $sheetIndex),
            ]);
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        } finally {
            @unlink($temporaryPath);
        }
    }
}
