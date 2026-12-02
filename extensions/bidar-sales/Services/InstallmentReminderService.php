<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use DateTimeImmutable;
use DateTimeZone;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\ORM\EntityManager;

final class InstallmentReminderService
{
    public function __construct(private EntityManager $entityManager, private SmsCampaignService $smsCampaignService) {}

    public function processForDate(?DateTimeImmutable $today = null): void
    {
        $integration = $this->entityManager->getEntityById('Integration', 'BidarPayment');
        if (!$integration) return;
        $today ??= new DateTimeImmutable('now', new DateTimeZone('Asia/Tehran'));
        $today = $today->setTimezone(new DateTimeZone('Asia/Tehran'))->setTime(0, 0);
        $tasks = [];
        if ((bool) $integration->get('followUpEnabled')) {
            $tasks[(int) ($integration->get('followUpDays') ?? 3)]['activity'] = true;
        }
        if ((bool) $integration->get('smsReminderEnabled')) {
            $tasks[(int) ($integration->get('smsReminderDays') ?? 1)]['sms'] = true;
        }
        foreach ($tasks as $daysAhead => $actions) {
            $targetDate = $today->modify('+' . $daysAhead . ' days')->format('Y-m-d');
            $installments = $this->entityManager->getRDBRepository('BidarPaymentInstallment')
                ->where(['status' => 'Pending', 'dueDate' => $targetDate])->find();
            foreach ($installments as $installment) {
                $opportunityId = (string) ($installment->get('opportunityId') ?? '');
                $opportunity = $opportunityId === '' ? null : $this->entityManager->getEntityById('Opportunity', $opportunityId);
                if ($opportunity === null) continue;
                $changed = false;
                if (($actions['activity'] ?? false) && !$installment->get('followUpActivityCreatedAt')) {
                    $activity = $this->entityManager->getNewEntity('Task');
                    EntityFieldSetter::set($activity, [
                        'name' => 'پیگیری سررسید قسط: ' . (string) $installment->get('name'),
                        'status' => 'Planned',
                        'dateEnd' => $targetDate . ' 09:00:00',
                        'parentType' => 'Opportunity',
                        'parentId' => $opportunityId,
                        'assignedUserId' => $opportunity->get('assignedUserId'),
                    ]);
                    $this->entityManager->saveEntity($activity);
                    $installment->set('followUpActivityCreatedAt', $today->format('Y-m-d H:i:s'));
                    $changed = true;
                }
                if (($actions['sms'] ?? false) && !$installment->get('reminderSentAt')) {
                    $contactId = (string) ($opportunity->get('contactId') ?? '');
                    $contact = $contactId === '' ? null : $this->entityManager->getEntityById('Contact', $contactId);
                    $phone = (string) ($contact?->get('phoneNumber') ?? '');
                    $template = trim((string) ($integration->get('smsReminderTemplate') ?? ''));
                    if ($phone !== '' && $template !== '') {
                        $message = $this->smsCampaignService->renderTemplate($template, [
                            'installmentAmount' => (int) $installment->get('amount'),
                            'dueDate' => $targetDate,
                            'contactName' => (string) ($contact?->get('name') ?? ''),
                        ]);
                        $result = $this->smsCampaignService->sendSms($phone, $message, $contactId, $opportunityId);
                        if (($result['status'] ?? '') === 'sent') {
                            $installment->set('reminderSentAt', $today->format('Y-m-d H:i:s'));
                            $changed = true;
                        }
                    }
                }
                if ($changed) $this->entityManager->saveEntity($installment);
            }
        }
    }
}
