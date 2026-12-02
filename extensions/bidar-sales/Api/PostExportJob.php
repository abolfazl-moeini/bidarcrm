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
use Espo\Core\InjectableFactory;
use Espo\Core\Select\SelectBuilderFactory;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\Modules\BidarSales\Services\XlsxWorkbookWriter;
use Espo\ORM\EntityManager;

final class PostExportJob implements Action
{
    private const array MODULES = [
        'Account' => 'شرکت‌ها', 'Contact' => 'اشخاص', 'Opportunity' => 'معاملات',
        'BidarCareCard' => 'کارت‌ها', 'BidarProduct' => 'محصولات', 'Task' => 'فعالیت‌ها', 'Note' => 'یادداشت‌ها',
    ];

    /**
     * Curated presentation columns. Exporting every internal attribute produces
     * hundreds of opaque columns and exceeds practical spreadsheet limits.
     * Missing fields are skipped automatically for older installations.
     *
     * @var array<string, array<string, string>>
     */
    private const array MODULE_COLUMNS = [
        'Account' => [
            'name' => 'نام شرکت', 'website' => 'وب‌سایت', 'industry' => 'صنعت',
            'phoneNumber' => 'تلفن', 'emailAddress' => 'ایمیل', 'billingAddressCity' => 'شهر',
            'assignedUserName' => 'مسئول', 'createdAt' => 'تاریخ ایجاد',
        ],
        'Contact' => [
            'name' => 'نام', 'firstName' => 'نام کوچک', 'lastName' => 'نام خانوادگی',
            'title' => 'سمت', 'accountName' => 'شرکت', 'phoneNumber' => 'تلفن',
            'emailAddress' => 'ایمیل', 'assignedUserName' => 'مسئول', 'createdAt' => 'تاریخ ایجاد',
        ],
        'Opportunity' => [
            'name' => 'عنوان معامله', 'accountName' => 'شرکت', 'stage' => 'مرحله',
            'amount' => 'مبلغ', 'currencyCode' => 'ارز', 'closeDate' => 'تاریخ بستن',
            'leadSource' => 'شیوه آشنایی', 'assignedUserName' => 'مسئول', 'createdAt' => 'تاریخ ایجاد',
        ],
        'BidarCareCard' => [
            'name' => 'عنوان کارت', 'cardType' => 'نوع', 'status' => 'وضعیت', 'priority' => 'اولویت',
            'dateEnd' => 'سررسید', 'contactName' => 'مخاطب', 'accountName' => 'شرکت',
            'assignedUserName' => 'مسئول', 'createdAt' => 'تاریخ ایجاد',
        ],
        'BidarProduct' => [
            'name' => 'نام محصول', 'sku' => 'کد کالا', 'category' => 'دسته‌بندی',
            'unitPrice' => 'قیمت واحد', 'isActive' => 'فعال', 'createdAt' => 'تاریخ ایجاد',
        ],
        'Task' => [
            'name' => 'موضوع فعالیت', 'status' => 'وضعیت', 'priority' => 'اولویت',
            'dateStart' => 'شروع', 'dateEnd' => 'سررسید', 'assignedUserName' => 'مسئول',
            'createdAt' => 'تاریخ ایجاد',
        ],
        'Note' => [
            'post' => 'متن یادداشت', 'parentType' => 'نوع پرونده', 'parentName' => 'پرونده',
            'createdByName' => 'ثبت‌کننده', 'createdAt' => 'تاریخ ایجاد',
        ],
    ];

    private ?SelectBuilderFactory $selectBuilderFactory;

    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Acl $acl = null,
        private ?User $user = null,
        ?SelectBuilderFactory $selectBuilderFactory = null,
        ?InjectableFactory $injectableFactory = null,
    ) {
        $createdFactory = $selectBuilderFactory === null && $injectableFactory !== null
            ? $injectableFactory->create(SelectBuilderFactory::class)
            : null;
        $this->selectBuilderFactory = $selectBuilderFactory ?? ($createdFactory instanceof SelectBuilderFactory ? $createdFactory : null);
    }

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->selectBuilderFactory || !$this->acl->checkScope('BidarExportJob', 'create')) throw new Forbidden('Export job creation is restricted.');
        $body = $request->getParsedBody();
        $data = is_object($body) ? (array) $body : (is_array($body) ? $body : []);
        $modules = $data['modules'] ?? null;
        if (!is_array($modules) || $modules === [] || count($modules) > count(self::MODULES)) throw new BadRequest('Select at least one supported export module.');
        $modules = array_values(array_unique(array_map('strval', $modules)));
        foreach ($modules as $module) {
            if (!isset(self::MODULES[$module]) || !$this->acl->checkScope($module, 'read') || (method_exists($this->acl, 'getPermissionLevel') && $this->acl->getPermissionLevel('exportPermission') === 'no')) throw new Forbidden('One or more selected modules cannot be exported.');
        }

        $sheets = [];
        $total = 0;
        foreach ($modules as $module) {
            $query = $this->selectBuilderFactory->create()->from($module)->withStrictAccessControl()->build();
            $records = $this->entityManager->getRDBRepository($module)->clone($query)->limit(0, 2001)->sth()->find();
            $forbidden = $this->acl->getScopeForbiddenFieldList($module, 'read') ?? [];
            $first = null;
            $allowed = [];
            $moduleRecordCount = 0;
            foreach ($records as $record) {
                if (!$this->acl->checkEntityRead($record)) continue;
                if ($moduleRecordCount >= 2000) throw new BadRequest('An export module exceeds the 2,000-record limit.');
                if ($first === null) {
                    $first = $record;
                    $attributeList = array_values(array_diff($record->getAttributeList(), $forbidden));
                    $definitions = array_intersect_key(self::MODULE_COLUMNS[$module] ?? array_combine($attributeList, $attributeList), array_flip($attributeList));
                    if ($definitions === []) {
                        $definitions = array_combine(array_slice($attributeList, 0, 30), array_slice($attributeList, 0, 30));
                    }
                    $allowed = array_keys($definitions);
                    $rows = [array_values($definitions)];
                }
                $rows[] = array_map(fn (string $field): mixed => $this->cellValue($record->get($field)), $allowed);
                $moduleRecordCount++;
                $total++;
            }
            if ($first === null) $rows = [['No records']];
            $sheets[self::MODULES[$module]] = $rows;
        }

        $job = $this->entityManager->getNewEntity('BidarExportJob');
        if (!$this->acl->checkEntityCreate($job)) throw new Forbidden('Export job creation denied.');
        $moduleNames = implode(', ', array_map(static fn (string $module): string => self::MODULES[$module], $modules));
        $expiresAt = date('Y-m-d H:i:s', time() + 30 * 86400);
        EntityFieldSetter::set($job, ['name' => 'Export in progress', 'moduleNames' => $moduleNames, 'recordCount' => $total, 'exportedAt' => date('Y-m-d H:i:s'), 'expiresAt' => $expiresAt, 'status' => 'Failed', 'assignedUserId' => $this->user->getId()]);
        $this->entityManager->saveEntity($job);
        $id = (string) $job->getId();
        $directory = rtrim((string) getcwd(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'bidar-exports';
        if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) throw new \RuntimeException('Could not create export storage.');
        $fileName = 'bidar-export-' . date('Ymd-His') . '-' . substr($id, 0, 8) . '.xlsx';
        $path = $directory . DIRECTORY_SEPARATOR . $id . '.xlsx';
        try {
            (new XlsxWorkbookWriter())->write($path, $sheets);
            EntityFieldSetter::set($job, ['name' => $fileName, 'fileName' => $fileName, 'status' => 'Completed']);
            $this->entityManager->saveEntity($job);
        } catch (\Throwable $exception) {
            @unlink($path);
            EntityFieldSetter::set($job, ['name' => 'Export failed', 'status' => 'Failed']);
            $this->entityManager->saveEntity($job);
            throw $exception;
        }

        return ResponseComposer::json(['id' => $id, 'name' => $fileName, 'moduleNames' => $moduleNames, 'recordCount' => $total, 'status' => 'Completed', 'expiresAt' => $expiresAt])->setStatus(201);
    }

    private function cellValue(mixed $value): string|int|float
    {
        if ($value === null) return '';
        if (is_int($value) || (is_float($value) && is_finite($value))) return $value;
        if (is_scalar($value)) return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', (string) $value) ?? '';
        if ($value instanceof \DateTimeInterface) return $value->format('Y-m-d H:i:s');
        return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '') ?? '';
    }
}
