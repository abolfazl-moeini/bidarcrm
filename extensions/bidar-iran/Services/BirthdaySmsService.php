<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Services;

use DateTimeImmutable;
use DateTimeZone;
use Espo\ORM\EntityManager;

final class BirthdaySmsService
{
    public function __construct(private EntityManager $entityManager, private ?SmsCampaignService $smsService = null) {}

    public function sendForDate(?DateTimeImmutable $date = null): int
    {
        $tehran = new DateTimeZone('Asia/Tehran');
        $date ??= new DateTimeImmutable('now', $tehran);
        $today = $date->setTimezone($tehran)->format('Y-m-d');
        $monthAndDay = $date->setTimezone($tehran)->format('m-d');
        $smsService = $this->smsService ?? new SmsCampaignService(null, $this->entityManager);
        $repository = $this->entityManager->getRDBRepository('Contact');
        $sent = 0;
        $offset = 0;
        do {
            $contacts = $repository->where(['birthdaySmsTemplateId!=' => null])->limit($offset, 500)->find();
            $batchCount = 0;
            foreach ($contacts as $contact) {
                $batchCount++;
                $birthDate = trim((string) ($contact->get('birthDate') ?? ''));
                $templateId = trim((string) ($contact->get('birthdaySmsTemplateId') ?? ''));
                if ($birthDate === '' || $templateId === '' || ($contact->get('birthdaySmsLastSentDate') ?? null) === $today) continue;
                try {
                    if ((new DateTimeImmutable($birthDate, $tehran))->setTimezone($tehran)->format('m-d') !== $monthAndDay) continue;
                } catch (\Throwable) {
                    continue;
                }
                $phone = trim((string) ($contact->get('phoneNumber') ?? ''));
                if ($phone === '') continue;
                $template = $this->entityManager->getEntityById('BidarSmsTemplate', $templateId);
                if ($template === null || $template->get('isActive') === false) continue;
                $body = trim((string) ($template->get('body') ?? ''));
                if ($body === '') continue;
                $body = $smsService->renderTemplate($body, [
                    'name' => (string) ($contact->get('name') ?? ''),
                    'contactName' => (string) ($contact->get('name') ?? ''),
                    'accountName' => (string) ($contact->get('accountName') ?? ''),
                ]);
                $result = $smsService->sendSms($phone, $body, $contact->getId());
                if (($result['success'] ?? false) !== true) continue;
                $contact->set('birthdaySmsLastSentDate', $today);
                $this->entityManager->saveEntity($contact);
                $sent++;
            }
            $offset += $batchCount;
        } while ($batchCount === 500);
        return $sent;
    }
}
