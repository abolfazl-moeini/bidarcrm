<?php
/**
 * BidarCRM - Demo Access & Presentation Data Seeder (CLI)
 *
 * Creates the demo identities and presentation fixtures used by the guided
 * demo:
 *   - sales  / sales123  (regular user, own records only)
 *   - manager / manager123 (sales manager, read-all/team reports)
 *   - admin  / admin      (system administrator, created by the installer)
 *
 * The script is idempotent. Run it inside the runtime container:
 *   docker exec bidar-lydian-app php scripts/seed-demo-access.php users
 *   docker exec bidar-lydian-app php scripts/seed-demo-access.php all
 *
 * Modes:
 *   users    Create/update roles, team and demo users only.
 *   all      Create users, presentation fixtures and record ownership (default).
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Forbidden: CLI execution only.\n");
}

$bootstrapPaths = [
    __DIR__ . '/bootstrap.php',
    dirname(__DIR__) . '/bootstrap.php',
    dirname(__DIR__) . '/engine/bootstrap.php',
];

$bootstrapLoaded = false;
foreach ($bootstrapPaths as $candidate) {
    if (file_exists($candidate)) {
        require_once $candidate;
        $bootstrapLoaded = true;
        break;
    }
}

if (!$bootstrapLoaded) {
    die("ERROR: bootstrap.php not found. Run this script from the installation root.\n");
}

use Espo\Core\Application;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;

$mode = $argv[1] ?? 'all';
if (!in_array($mode, ['users', 'all'], true)) {
    die("Usage: php seed-demo-access.php [users|all]\n");
}

$writeLine = static function (string $message): void {
    echo $message . "\n";
};

try {
    $application = new Application();
    $container = $application->getContainer();
    $container->get('applicationUser')->setupSystemUser();
    /** @var EntityManager $em */
    $em = $container->get('entityManager');

    $userRepository = $em->getRepository('User');
    $admin = $userRepository->where(['type' => 'admin', 'deleted' => false])->findOne();
    if (!$admin) {
        throw new RuntimeException('An admin user is required before demo users can be seeded.');
    }
    $adminId = (string) $admin->getId();

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------
    $findOne = static function (string $entityType, array $where) use ($em): ?Entity {
        return $em->getRepository($entityType)->where(array_merge($where, ['deleted' => false]))->findOne();
    };

    $ensure = static function (string $entityType, array $where, array $values) use ($em, $findOne): Entity {
        $entity = $findOne($entityType, $where);
        if (!$entity) {
            $entity = $em->getNewEntity($entityType);
            foreach ($where as $key => $value) {
                $entity->set($key, $value);
            }
        }
        foreach ($values as $key => $value) {
            $entity->set($key, $value);
        }
        $em->saveEntity($entity);

        return $entity;
    };

    // Sales scope: own records only. Read-only access to configuration needed
    // for pickers and the settings screens.
    $salesData = [];
    foreach ([
        'Contact', 'Account', 'Opportunity', 'Lead', 'Task', 'Call', 'Meeting', 'Note',
        'BidarCareCard', 'BidarDealItem', 'BidarInvoiceDocument', 'BidarPaymentInstallment',
        'BidarPaymentTransaction', 'BidarSurvey', 'BidarSurveyResponse', 'BidarReservationCalendar',
        'BidarSavedFilter', 'BidarSmsMessage', 'Document', 'Notification',
    ] as $scope) {
        $salesData[$scope] = ['create' => 'yes', 'read' => 'own', 'edit' => 'own', 'delete' => 'no', 'stream' => 'own'];
    }
    foreach ([
        'BidarProduct', 'BidarLeadSource', 'BidarLossReason', 'BidarCustomerGroup', 'BidarCurrency',
        'BidarInvoiceTemplate', 'BidarSmsTemplate', 'BidarSmsLine', 'BidarCustomField', 'BidarGoal',
        'BidarNoteHashtag', 'BidarWebform', 'User', 'Team', 'Integration',
    ] as $scope) {
        $salesData[$scope] = ['create' => 'no', 'read' => 'all', 'edit' => 'no', 'delete' => 'no'];
    }
    $salesData['Import'] = false;

    // Manager scope: all CRM records and sales configuration, but no user or
    // role administration.
    $managerData = [];
    foreach ([
        'Contact', 'Account', 'Opportunity', 'Lead', 'Task', 'Call', 'Meeting', 'Note',
        'BidarCareCard', 'BidarDealItem', 'BidarInvoiceDocument', 'BidarPaymentInstallment',
        'BidarPaymentTransaction', 'BidarSurvey', 'BidarSurveyResponse', 'BidarReservationCalendar',
        'BidarSmsMessage', 'Document', 'Notification', 'ActionHistoryRecord',
    ] as $scope) {
        $managerData[$scope] = ['create' => 'yes', 'read' => 'all', 'edit' => 'all', 'delete' => 'no', 'stream' => 'all'];
    }
    foreach ([
        'BidarProduct', 'BidarLeadSource', 'BidarLossReason', 'BidarCustomerGroup', 'BidarCurrency',
        'BidarInvoiceTemplate', 'BidarSmsTemplate', 'BidarSmsLine', 'BidarSmsRule', 'BidarSmsApproval',
        'BidarCustomField', 'BidarGoal', 'BidarNoteHashtag', 'BidarWebform',
        'User', 'Team', 'Integration',
    ] as $scope) {
        $managerData[$scope] = ['create' => 'yes', 'read' => 'all', 'edit' => 'all', 'delete' => 'no'];
    }
    $managerData['BidarSavedFilter'] = ['create' => 'yes', 'read' => 'all', 'edit' => 'own', 'delete' => 'yes'];
    $managerData['BidarImportLog'] = ['create' => 'yes', 'read' => 'all', 'edit' => 'no', 'delete' => 'no'];
    $managerData['BidarExportJob'] = ['create' => 'yes', 'read' => 'all', 'edit' => 'no', 'delete' => 'no'];
    $managerData['Import'] = false;

    $salesRole = $ensure('Role', ['name' => 'کارشناس فروش'], [
        'data' => $salesData,
        'fieldData' => ['Opportunity' => ['amount' => ['read' => 'yes', 'edit' => 'yes']]],
        'exportPermission' => 'no',
        'massUpdatePermission' => 'no',
    ]);

    $managerRole = $ensure('Role', ['name' => 'مدیر ارشد فروش'], [
        'data' => $managerData,
        'fieldData' => ['Opportunity' => ['amount' => ['read' => 'yes', 'edit' => 'yes']]],
        'exportPermission' => 'yes',
        'massUpdatePermission' => 'yes',
    ]);

    $team = $ensure('Team', ['name' => 'تیم فروش سازمانی'], []);

    $ensureUser = static function (string $userName, array $values, Entity $role, Entity $team) use ($em, $userRepository, $findOne): Entity {
        $user = $findOne('User', ['userName' => $userName]) ?? $em->getNewEntity('User');
        foreach ($values as $key => $value) {
            $user->set($key, $value);
        }
        $user->set('type', 'regular');
        $user->set('isActive', true);
        $user->set('password', password_hash((string) $values['password'], PASSWORD_BCRYPT));
        $user->set('rolesIds', [(string) $role->getId()]);
        $user->set('teamsIds', [(string) $team->getId()]);
        $em->saveEntity($user);

        return $user;
    };

    $sales = $ensureUser('sales', [
        'userName' => 'sales',
        'password' => 'sales123',
        'firstName' => 'سارا',
        'lastName' => 'محمدی',
        'title' => 'کارشناس فروش',
        'emailAddress' => 'sales@bidar.demo',
        'phoneNumber' => '09121234567',
    ], $salesRole, $team);

    $manager = $ensureUser('manager', [
        'userName' => 'manager',
        'password' => 'manager123',
        'firstName' => 'رضا',
        'lastName' => 'کریمی',
        'title' => 'مدیر ارشد فروش',
        'emailAddress' => 'manager@bidar.demo',
        'phoneNumber' => '09121112233',
    ], $managerRole, $team);

    $salesId = (string) $sales->getId();
    $managerId = (string) $manager->getId();

    $writeLine("✔ نقش‌ها و کاربران دمو آماده شدند: sales / manager");

    if ($mode === 'users') {
        return;
    }

    // Reservation settings must be enabled before the public booking link works.
    $reservationIntegration = $findOne('Integration', ['id' => 'BidarReservation']);
    if (!$reservationIntegration) {
        $reservationIntegration = $em->getNewEntity('Integration');
        $reservationIntegration->set('id', 'BidarReservation');
    }
    if ($reservationIntegration) {
        $publicToken = trim((string) $reservationIntegration->get('publicToken'));
        if ($publicToken === '') {
            $publicToken = bin2hex(random_bytes(32));
        }
        $reservationIntegration->set([
            'enabled' => true,
            'assignedUserId' => $salesId,
            'durationMinutes' => 30,
            'startTime' => '09:00',
            'endTime' => '17:00',
            'bufferBeforeMinutes' => 10,
            'bufferAfterMinutes' => 10,
            'publicToken' => $publicToken,
        ]);
        $em->saveEntity($reservationIntegration, ['silent' => true, 'skipHooks' => true]);
        $writeLine("✔ تنظیمات رزرواسیون و پیوند عمومی آماده شد.");
    }

    // ---------------------------------------------------------------------
    // Presentation fixtures
    // ---------------------------------------------------------------------
    foreach ([
        ['name' => 'وب‌سایت', 'adCost' => 0],
        ['name' => 'نمایشگاه تخصصی صنعت', 'adCost' => 15000000],
        ['name' => 'معرفی مشتری', 'adCost' => 0],
        ['name' => 'کمپین اینستاگرام', 'adCost' => 5000000],
        ['name' => 'تماس ورودی', 'adCost' => 0],
    ] as $source) {
        $ensure('BidarLeadSource', ['name' => $source['name']], ['adCost' => $source['adCost'], 'isActive' => true]);
    }

    foreach (['قیمت بالا', 'انتخاب رقیب', 'عدم تخصیص بودجه', 'توقف پروژه'] as $reason) {
        $ensure('BidarLossReason', ['name' => $reason], ['isActive' => true]);
    }

    foreach (['#فروش', '#پیگیری', '#قرارداد', '#پشتیبانی', '#دمو'] as $hashtag) {
        $ensure('BidarNoteHashtag', ['name' => $hashtag], ['isActive' => true]);
    }

    foreach ([
        ['name' => 'ویژه (VIP)', 'color' => '#f59e0b'],
        ['name' => 'مشتری وفادار', 'color' => '#10b981'],
        ['name' => 'خرید اول', 'color' => '#3b82f6'],
        ['name' => 'نمایشگاه', 'color' => '#8b5cf6'],
        ['name' => 'نمایندگی فروش', 'color' => '#ef4444'],
    ] as $group) {
        $ensure('BidarCustomerGroup', ['name' => $group['name']], [
            'color' => $group['color'],
            'isActive' => true,
        ]);
    }

    foreach ([
        ['entityType' => 'Opportunity', 'fieldKey' => 'decisionMaker', 'label' => 'تصمیم‌گیرنده نهایی', 'fieldType' => 'varchar', 'showInSidebar' => true],
        ['entityType' => 'Opportunity', 'fieldKey' => 'purchaseTimeframe', 'label' => 'بازه خرید', 'fieldType' => 'varchar', 'showInSidebar' => true],
        ['entityType' => 'Contact', 'fieldKey' => 'birthDateJalali', 'label' => 'تاریخ تولد', 'fieldType' => 'date', 'showInSidebar' => true],
        ['entityType' => 'Account', 'fieldKey' => 'economicCode', 'label' => 'کد اقتصادی', 'fieldType' => 'varchar', 'showInSidebar' => true],
    ] as $field) {
        $ensure('BidarCustomField', ['entityType' => $field['entityType'], 'fieldKey' => $field['fieldKey']], array_merge($field, [
            'options' => [],
            'required' => false,
            'showInForm' => true,
            'isActive' => true,
        ]));
    }

    $irt = $ensure('BidarCurrency', ['code' => 'IRT'], [
        'name' => 'تومان ایران',
        'exchangeRate' => 1,
        'precision' => 0,
        'isBase' => true,
        'isActive' => true,
    ]);
    $ensure('BidarCurrency', ['code' => 'USD'], [
        'name' => 'دلار آمریکا',
        'exchangeRate' => 500000,
        'precision' => 2,
        'isBase' => false,
        'isActive' => true,
    ]);
    $writeLine("✔ تنظیمات پایه دمو (منابع، دلایل، گروه‌ها، فیلدها و ارزها) آماده شد.");

    $ensure('BidarSurvey', ['name' => 'نظرسنجی رضایت مشتریان بیدار'], [
        'description' => 'سنجش رضایت تصمیم‌گیرندگان پس از جلسه دمو و تحویل پیش‌فاکتور.',
        'status' => 'Active',
        'questions' => [
            [
                'id' => 'q1',
                'prompt' => 'کیفیت جلسه دمو و پاسخ‌گویی کارشناس را چگونه ارزیابی می‌کنید؟',
                'required' => true,
                'options' => [
                    ['id' => 'q1o1', 'label' => 'عالی', 'score' => 5],
                    ['id' => 'q1o2', 'label' => 'خوب', 'score' => 4],
                    ['id' => 'q1o3', 'label' => 'نیازمند بهبود', 'score' => 2],
                ],
            ],
            [
                'id' => 'q2',
                'prompt' => 'احتمال ادامه همکاری با بیدار را چقدر می‌دانید؟',
                'required' => true,
                'options' => [
                    ['id' => 'q2o1', 'label' => 'قطعاً ادامه می‌دهیم', 'score' => 5],
                    ['id' => 'q2o2', 'label' => 'احتمال زیاد', 'score' => 3],
                    ['id' => 'q2o3', 'label' => 'در حال بررسی', 'score' => 1],
                ],
            ],
        ],
        'responseCount' => 0,
    ]);

    // ---------------------------------------------------------------------
    // Ownership: sales owns the operating demo records; the lost deal stays
    // with the manager so the two access levels visibly differ.
    // ---------------------------------------------------------------------
    $pipeline = $findOne('Pipeline', ['name' => 'کاریز اصلی فروش']);
    $stages = $pipeline
        ? $em->getRepository('PipelineStage')->where(['pipelineId' => $pipeline->getId(), 'deleted' => false])->order('order', 'asc')->find()
        : [];
    $firstStage = $stages[0] ?? null;

    $lostDeal = $findOne('Opportunity', ['stage' => 'Closed Lost']);
    $lostAccountId = $lostDeal?->get('accountId');
    $lostContactId = $lostDeal?->get('contactId');

    $changeOwnership = static function (string $entityType, ?string $targetId, array $excludeIds = []) use ($em, $adminId): int {
        $changed = 0;
        $records = $em->getRepository($entityType)->where(['deleted' => false])->find();
        foreach ($records as $record) {
            if (in_array((string) $record->getId(), $excludeIds, true)) {
                continue;
            }
            $assignedUserId = $record->get('assignedUserId');
            if ($assignedUserId !== null && $assignedUserId !== $adminId) {
                continue;
            }
            $record->set('assignedUserId', $targetId);
            $em->saveEntity($record, ['silent' => true, 'skipHooks' => true]);
            $changed++;
        }

        return $changed;
    };

    foreach (['Account', 'Contact', 'Opportunity', 'Lead', 'Task', 'Call', 'Meeting', 'BidarGoal', 'BidarCareCard', 'BidarInvoiceDocument', 'BidarPaymentInstallment'] as $entityType) {
        $changeOwnership($entityType, $salesId);
    }

    if ($lostDeal) {
        $lostDeal->set('assignedUserId', $managerId);
        $em->saveEntity($lostDeal, ['silent' => true, 'skipHooks' => true]);
    }
    // The lost deal may share its account/contact with deals the sales user
    // owns. CRM master data must stay readable for sales; only the lost deal
    // itself is restricted to the manager.
    foreach (['Account' => $lostAccountId, 'Contact' => $lostContactId] as $entityType => $recordId) {
        if (is_string($recordId) && $recordId !== '') {
            $record = $em->getEntityById($entityType, $recordId);
            if ($record && $record->get('assignedUserId') !== $salesId) {
                $record->set('assignedUserId', $salesId);
                $em->saveEntity($record, ['silent' => true, 'skipHooks' => true]);
            }
        }
    }

    // Line items inherit the owner of their parent deal. Otherwise a sales user
    // with own-record ACL cannot see or invoice seeded items that were created
    // without an assigned user.
    foreach ($em->getRepository('BidarDealItem')->where(['deleted' => false])->find() as $item) {
        $opportunityId = (string) ($item->get('opportunityId') ?? '');
        if ($opportunityId === '') {
            continue;
        }
        $opportunity = $em->getEntityById('Opportunity', $opportunityId);
        $ownerId = $opportunity?->get('assignedUserId');
        if (is_string($ownerId) && $ownerId !== '' && $item->get('assignedUserId') !== $ownerId) {
            $item->set('assignedUserId', $ownerId);
            $em->saveEntity($item, ['silent' => true, 'skipHooks' => true]);
        }
    }

    $writeLine("✔ مالکیت رکوردها تنظیم شد (کارشناس فروش: رکوردهای جاری، مدیر: معامله از دست‌رفته).");

    // ---------------------------------------------------------------------
    // Web form
    // ---------------------------------------------------------------------
    if ($pipeline && $firstStage) {
        $websiteSource = $findOne('BidarLeadSource', ['name' => 'وب‌سایت']);
        $ensure('BidarWebform', ['name' => 'درخواست دمو سایت بیدار'], [
            'publicToken' => bin2hex(random_bytes(32)),
            'status' => 'Active',
            'outputEntity' => 'Opportunity',
            'titlePrefix' => 'درخواست دمو',
            'pipelineId' => (string) $pipeline->getId(),
            'pipelineStageId' => (string) $firstStage->getId(),
            'leadSourceId' => $websiteSource ? (string) $websiteSource->getId() : null,
            'fieldDefinitions' => [
                ['key' => 'name', 'label' => 'نام و نام خانوادگی'],
                ['key' => 'phoneNumber', 'label' => 'شماره تماس'],
                ['key' => 'emailAddress', 'label' => 'ایمیل'],
                ['key' => 'accountName', 'label' => 'نام شرکت'],
                ['key' => 'description', 'label' => 'توضیحات'],
            ],
            'requiredFields' => ['name', 'phoneNumber'],
            'assigneeIds' => [$salesId, $managerId],
            'introText' => 'برای دریافت دموی اختصاصی بیدار، فرم زیر را تکمیل کنید.',
            'thankYouMessage' => 'درخواست شما ثبت شد؛ کارشناس فروش بیدار با شما تماس می‌گیرد.',
            'submissionCount' => 0,
        ]);
        $writeLine("✔ وب‌فرم دمو آماده شد.");
    }

    // ---------------------------------------------------------------------
    // Care cards
    // ---------------------------------------------------------------------
    $deals = $em->getRepository('Opportunity')->where(['deleted' => false])->order('createdAt', 'desc')->limit(0, 4)->find();
    $contacts = $em->getRepository('Contact')->where(['deleted' => false])->limit(0, 2)->find();
    $cardFixtures = [
        ['name' => 'تماس پیگیری پس از جلسه دمو', 'cardType' => 'Activity', 'status' => 'New', 'priority' => 'High'],
        ['name' => 'ارسال پیش‌فاکتور نهایی', 'cardType' => 'Kanban', 'status' => 'InProgress', 'priority' => 'Normal'],
        ['name' => 'پیگیری تیکت نصب و راه‌اندازی', 'cardType' => 'Ticket', 'status' => 'Waiting', 'priority' => 'Urgent'],
        ['name' => 'تحویل مستندات و آموزش کاربران', 'cardType' => 'Activity', 'status' => 'Closed', 'priority' => 'Low'],
    ];
    foreach ($cardFixtures as $index => $fixture) {
        $contactForCard = $contacts !== [] ? $contacts[$index % count($contacts)] : null;
        $dealForCard = $deals !== [] ? $deals[$index % count($deals)] : null;
        $ensure('BidarCareCard', ['name' => $fixture['name']], array_merge($fixture, [
            'description' => 'کارت نمونه دمو برای نمایش چرخه پیگیری پس از فروش.',
            'dateEnd' => date('Y-m-d', strtotime('+' . ($index + 1) . ' days')),
            'assignedUserId' => $salesId,
            'contactId' => $contactForCard ? (string) $contactForCard->getId() : null,
            'opportunityId' => $dealForCard ? (string) $dealForCard->getId() : null,
            'bidarCustomFieldValues' => [],
        ]));
    }
    $writeLine("✔ کارت‌های پیگیری دمو آماده شدند.");

    // ---------------------------------------------------------------------
    // Reservation
    // ---------------------------------------------------------------------
    if ($contacts !== []) {
        $startAt = date('Y-m-d H:i:s', strtotime('tomorrow 10:00'));
        $endAt = date('Y-m-d H:i:s', strtotime('tomorrow 10:30'));
        $contact = $contacts[0];
        $ensure('BidarReservationCalendar', ['name' => 'جلسه مشاوره فروش - دمو'], [
            'startAt' => $startAt,
            'endAt' => $endAt,
            'bufferBeforeMinutes' => 10,
            'bufferAfterMinutes' => 10,
            'status' => 'Scheduled',
            'contactName' => trim($contact->get('firstName') . ' ' . $contact->get('lastName')),
            'contactPhone' => (string) $contact->get('phoneNumber'),
            'description' => 'جلسه معرفی راهکار بیدار و بررسی نیازمندی‌های تیم فروش.',
            'assignedUserId' => $salesId,
            'contactId' => (string) $contact->getId(),
        ]);
        $writeLine("✔ نوبت رزرواسیون دمو آماده شد.");
    }

    // ---------------------------------------------------------------------
    // Saved advanced filter
    // ---------------------------------------------------------------------
    $ensure('BidarSavedFilter', ['name' => 'معاملات با ارزش بالای ۱۰ میلیون', 'entityType' => 'Opportunity'], [
        'logicalOperator' => 'AND',
        'rules' => [
            ['field' => 'amount', 'operator' => 'greaterThan', 'value' => 10000000],
        ],
        'columns' => ['name', 'amount', 'stage', 'assignedUserName'],
        'shareLevel' => 'public',
        'ownerId' => $salesId,
    ]);
    $writeLine("✔ فیلتر ذخیره‌شده دمو آماده شد.");

    // ---------------------------------------------------------------------
    // Voice / SMS / export / invoicing settings should not be empty in demo.
    // Use disabled/safe defaults so nothing tries to call an external provider.
    // ---------------------------------------------------------------------
    $ensure('BidarSmsLine', ['name' => 'خط خدماتی دمو'], [
        'provider' => 'Kavenegar',
        'apiKey' => '',
        'senderLine' => '10004346',
        'isDefault' => true,
    ]);
    $ensure('BidarSmsRule', ['name' => 'پاسخ خودکار به کلیدواژه قیمت'], [
        'keyword' => 'قیمت',
        'replyText' => 'برای دریافت لیست قیمت، با کارشناس فروش بیدار تماس بگیرید.',
        'matchType' => 'contains',
        'isActive' => true,
        'addSender' => true,
    ]);
    $ensure('BidarInvoiceTemplate', ['name' => 'قالب رسمی پیش‌فاکتور بیدار', 'documentType' => 'Proforma'], [
        'accentColor' => '#0f766e',
        'fontFamily' => 'Vazirmatn',
        'columns' => ['row', 'name', 'quantity', 'unitPrice', 'discount', 'total'],
    ]);

    $writeLine("✔ تنظیمات دمو تکمیل شد.");
    $writeLine("demo-access seeding completed.");
} catch (Throwable $exception) {
    fwrite(STDERR, "Demo access seeding failed: " . $exception->getMessage() . "\n");
    fwrite(STDERR, $exception->getTraceAsString() . "\n");
    exit(1);
}
