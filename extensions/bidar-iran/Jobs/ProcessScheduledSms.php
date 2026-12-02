<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Jobs;

use DateTimeImmutable;
use DateTimeZone;
use Espo\Core\Job\JobDataLess;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\ORM\EntityManager;

final class ProcessScheduledSms implements JobDataLess
{
    public function __construct(private EntityManager $entityManager, private ?SmsCampaignService $service = null) {}

    public function run(): void
    {
        $now = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d H:i:s');
        $query = $this->entityManager->getRDBRepository('BidarSmsMessage')
            ->where(['status' => 'scheduled', 'scheduledAt<=' => $now])
            ->limit(0, 100);
        $service = $this->service ?? new SmsCampaignService(null, $this->entityManager);
        foreach ($query->find() as $message) {
            $service->processScheduledSms($message);
        }
    }
}
