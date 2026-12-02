<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use DateTimeImmutable;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\Modules\BidarSales\Services\InstallmentReminderService;
use Espo\ORM\Entity;
use Espo\ORM\EntityCollection;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use PHPUnit\Framework\TestCase;

final class InstallmentReminderServiceTest extends TestCase
{
    public function testDoesNotProcessOrSendWhenBothAutomationsAreDisabled(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnMap([
            ['followUpEnabled', false], ['smsReminderEnabled', false],
        ]);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects(self::once())->method('getEntityById')->with('Integration', 'BidarPayment')->willReturn($integration);
        $manager->expects(self::never())->method('getRDBRepository');
        $sms = $this->createMock(SmsCampaignService::class);
        $sms->expects(self::never())->method('sendSms');

        (new InstallmentReminderService($manager, $sms))->processForDate(new DateTimeImmutable('2026-12-01T00:00:00+03:30'));
    }

    public function testSelectsOnlyPendingInstallmentsDueOnConfiguredReminderDate(): void
    {
        $integration = $this->createMock(Entity::class);
        $integration->method('get')->willReturnMap([
            ['followUpEnabled', true], ['followUpDays', 3], ['smsReminderEnabled', false],
        ]);
        $repository = $this->createMock(RDBRepository::class);
        $query = $this->createMock(RDBSelectBuilder::class);
        $repository->expects(self::once())->method('where')->with(['status' => 'Pending', 'dueDate' => '2026-12-04'])->willReturn($query);
        $query->expects(self::once())->method('find')->willReturn(new EntityCollection([]));
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->with('Integration', 'BidarPayment')->willReturn($integration);
        $manager->expects(self::once())->method('getRDBRepository')->with('BidarPaymentInstallment')->willReturn($repository);
        $sms = $this->createMock(SmsCampaignService::class);

        (new InstallmentReminderService($manager, $sms))->processForDate(new DateTimeImmutable('2026-12-01T00:00:00+03:30'));
    }
}
