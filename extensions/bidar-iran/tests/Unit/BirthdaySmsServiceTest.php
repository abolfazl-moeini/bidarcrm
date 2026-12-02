<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use DateTimeImmutable;
use DateTimeZone;
use Espo\Modules\BidarIran\Services\BirthdaySmsService;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\ORM\Entity;
use Espo\ORM\EntityCollection;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use PHPUnit\Framework\TestCase;

final class BirthdaySmsServiceTest extends TestCase
{
    public function testSendsConfiguredBirthdayTemplateOncePerLocalDate(): void
    {
        $today = new DateTimeImmutable('2026-06-01 09:00:00', new DateTimeZone('Asia/Tehran'));
        $contact = $this->createMock(Entity::class);
        $contact->method('getId')->willReturn('contact-1');
        $contact->method('get')->willReturnCallback(static fn (string $field) => [
            'birthDate' => '1990-06-01', 'birthdaySmsTemplateId' => 'template-1', 'birthdaySmsLastSentDate' => null,
            'phoneNumber' => '09120000000', 'name' => 'علی رضایی', 'accountName' => 'شرکت امید',
        ][$field] ?? null);
        $contact->expects($this->once())->method('set')->with('birthdaySmsLastSentDate', '2026-06-01')->willReturnSelf();
        $template = $this->createMock(Entity::class);
        $template->method('get')->willReturnCallback(static fn (string $field) => ['isActive' => true, 'body' => 'سلام [#contactName] از [#accountName]'][$field] ?? null);
        $query = $this->createMock(RDBSelectBuilder::class);
        $query->method('limit')->willReturnSelf();
        $query->method('find')->willReturn(new EntityCollection([$contact]));
        $repository = $this->createMock(RDBRepository::class);
        $repository->method('where')->with(['birthdaySmsTemplateId!=' => null])->willReturn($query);
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->method('getRDBRepository')->with('Contact')->willReturn($repository);
        $entityManager->method('getEntityById')->with('BidarSmsTemplate', 'template-1')->willReturn($template);
        $entityManager->expects($this->once())->method('saveEntity')->with($contact);
        $campaign = $this->createMock(SmsCampaignService::class);
        $campaign->expects($this->once())->method('renderTemplate')->with('سلام [#contactName] از [#accountName]', ['name' => 'علی رضایی', 'contactName' => 'علی رضایی', 'accountName' => 'شرکت امید'])->willReturn('سلام علی رضایی از شرکت امید');
        $campaign->expects($this->once())->method('sendSms')->with('09120000000', 'سلام علی رضایی از شرکت امید', 'contact-1')->willReturn(['success' => true]);

        $sent = (new BirthdaySmsService($entityManager, $campaign))->sendForDate($today);
        $this->assertSame(1, $sent);
    }
}
