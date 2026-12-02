<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Jobs;

use Espo\Core\Job\JobDataLess;
use Espo\Modules\BidarIran\Services\BirthdaySmsService;

final class ProcessBirthdaySms implements JobDataLess
{
    public function __construct(private BirthdaySmsService $service) {}

    public function run(): void
    {
        $this->service->sendForDate();
    }
}
