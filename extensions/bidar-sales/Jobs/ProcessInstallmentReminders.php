<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Jobs;

use Espo\Core\Job\JobDataLess;
use Espo\Modules\BidarSales\Services\InstallmentReminderService;

final class ProcessInstallmentReminders implements JobDataLess
{
    public function __construct(private InstallmentReminderService $service) {}

    public function run(): void
    {
        $this->service->processForDate();
    }
}
