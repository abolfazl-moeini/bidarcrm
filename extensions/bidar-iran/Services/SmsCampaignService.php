<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Services;

use Espo\Modules\BidarIran\Sms\DirectSmsSender;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use DateTimeImmutable;
use DateTimeZone;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class SmsCampaignService
{
    private DirectSmsSender $sender;
    private ?EntityManager $entityManager;

    public function __construct(
        ?DirectSmsSender $sender = null,
        ?EntityManager $entityManager = null
    ) {
        $this->entityManager = $entityManager;
        $this->sender = $sender ?? (new SmsSenderFactory())->create($entityManager);
    }

    public function getSender(): DirectSmsSender
    {
        return $this->sender;
    }

    /**
     * Replaces {contactName}, {accountName}, {dealName} and custom {variables} in template string.
     *
     * @param array<string, mixed> $variables
     */
    public function renderTemplate(string $template, array $variables = []): string
    {
        $map = [];
        foreach ($variables as $key => $value) {
            $cleanedKey = trim((string) $key, '{}');
            if ($cleanedKey === '' || (!is_scalar($value) && !$value instanceof \Stringable)) continue;
            $map['{' . $cleanedKey . '}'] = (string) $value;
            $map['[#' . $cleanedKey . ']'] = (string) $value;
        }

        return strtr($template, $map);
    }

    /**
     * Retrieve SMS template entity by ID, excluding inactive templates.
     */
    public function getTemplateEntity(string $templateId): ?Entity
    {
        if ($this->entityManager === null) {
            return null;
        }

        $template = $this->entityManager->getEntityById('BidarSmsTemplate', $templateId);
        if ($template === null) {
            return null;
        }

        if ($template->get('isActive') === false) {
            return null;
        }

        return $template;
    }

    /**
     * Retrieve SMS template body by ID from metadata/database.
     */
    public function getTemplateBody(string $templateId): ?string
    {
        $template = $this->getTemplateEntity($templateId);
        if ($template === null) {
            return null;
        }

        $body = trim((string) ($template->get('body') ?? ''));
        return $body === '' ? null : $body;
    }

    /**
     * Send single SMS and log result into BidarSmsMessage.
     *
     * @return array{
     *     success: bool,
     *     status: string,
     *     phoneNumber: string,
     *     message: string,
     *     id: ?string,
     *     error?: string
     * }
     */
    public function sendSms(
        string $phoneNumber,
        string $message,
        ?string $contactId = null,
        ?string $opportunityId = null
    ): array {
        $status = 'failed';
        $error = null;
        $smsRecordId = null;
        $logError = null;
        $normalizer = new \Espo\Modules\BidarIran\Support\IranPhoneNormalizer();
        $normalizedPhone = $normalizer->toLocal($phoneNumber) ?? substr(trim($phoneNumber), 0, 32);

        try {
            $dispatched = $this->sender->sendDirect($phoneNumber, $message);
            if ($dispatched) {
                $status = 'sent';
            }
        } catch (Throwable $e) {
            $status = 'failed';
            $error = $e->getMessage();
        }

        if ($this->entityManager !== null) {
            try {
                $smsRecord = $this->entityManager->getNewEntity('BidarSmsMessage');
                $smsRecord->set('phoneNumber', $normalizedPhone);
                $smsRecord->set('body', $message);
                $smsRecord->set('status', $status);
                if ($contactId !== null) {
                    $smsRecord->set('contactId', $contactId);
                }
                if ($opportunityId !== null) {
                    $smsRecord->set('opportunityId', $opportunityId);
                }

                $providerMessageId = $status === 'sent' && method_exists($this->sender, 'getLastProviderMessageId') ? $this->sender->getLastProviderMessageId() : null;
                if (is_string($providerMessageId) && $providerMessageId !== '') $smsRecord->set('providerMessageId', substr($providerMessageId, 0, 64));
                $this->entityManager->saveEntity($smsRecord);
                $smsRecordId = $smsRecord->getId();
            } catch (Throwable $e) {
                // Log failure should not override dispatch outcome
                $logError = 'SMS dispatch result could not be logged.';
            }
        }

        $result = [
            'success' => $status === 'sent',
            'status' => $status,
            'phoneNumber' => $phoneNumber,
            'message' => $message,
            'id' => $smsRecordId,
        ];

        if ($error !== null) {
            $result['error'] = $error;
        }
        if ($logError !== null) $result['logError'] = $logError;

        return $result;
    }

    /** @return array{success: bool, status: string, phoneNumber: string, message: string, id: ?string, scheduledAt: string} */
    public function scheduleSms(string $phoneNumber, string $message, string $scheduledAt, ?string $contactId = null, ?string $opportunityId = null): array
    {
        if ($this->entityManager === null) throw new RuntimeException('SMS scheduling requires an entity manager.');
        $normalizer = new \Espo\Modules\BidarIran\Support\IranPhoneNormalizer();
        $normalizedPhone = $normalizer->toLocalMobile($phoneNumber);
        if ($normalizedPhone === null) throw new InvalidArgumentException('A valid Iranian mobile phone is required.');
        $message = trim($message);
        if ($message === '') throw new InvalidArgumentException('SMS message must not be empty.');
        try {
            $date = new DateTimeImmutable($scheduledAt);
        } catch (Throwable $error) {
            throw new InvalidArgumentException('A valid scheduled date and time are required.', 0, $error);
        }
        if ($date->getTimestamp() <= time()) throw new InvalidArgumentException('Scheduled SMS time must be in the future.');
        $formattedDate = $date->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');

        $record = $this->entityManager->getNewEntity('BidarSmsMessage');
        $record->set('phoneNumber', $normalizedPhone);
        $record->set('body', $message);
        $record->set('status', 'scheduled');
        $record->set('scheduledAt', $formattedDate);
        if ($contactId !== null) $record->set('contactId', $contactId);
        if ($opportunityId !== null) $record->set('opportunityId', $opportunityId);
        $this->entityManager->saveEntity($record);

        return ['success' => true, 'status' => 'scheduled', 'phoneNumber' => $normalizedPhone, 'message' => $message, 'id' => $record->getId(), 'scheduledAt' => $formattedDate];
    }

    /** @return array{success: bool, status: string, id: ?string} */
    public function processScheduledSms(Entity $record): array
    {
        if ($record->get('status') !== 'scheduled') return ['success' => false, 'status' => (string) $record->get('status'), 'id' => $record->getId()];
        try {
            $scheduledAt = new DateTimeImmutable((string) $record->get('scheduledAt'), new DateTimeZone('UTC'));
        } catch (Throwable) {
            $record->set('status', 'failed');
            if ($this->entityManager !== null) $this->entityManager->saveEntity($record);
            return ['success' => false, 'status' => 'failed', 'id' => $record->getId()];
        }
        if ($scheduledAt->getTimestamp() > time()) return ['success' => false, 'status' => 'scheduled', 'id' => $record->getId()];

        $record->set('status', 'processing');
        if ($this->entityManager !== null) $this->entityManager->saveEntity($record);
        $status = 'failed';
        try {
            $phone = (string) $record->get('phoneNumber');
            $message = (string) $record->get('body');
            if ($phone === '' || trim($message) === '') throw new InvalidArgumentException('Scheduled SMS is missing recipient or message.');
            if ($this->sender->sendDirect($phone, $message)) {
                $status = 'sent';
                if (method_exists($this->sender, 'getLastProviderMessageId')) {
                    $providerMessageId = $this->sender->getLastProviderMessageId();
                    if (is_string($providerMessageId) && $providerMessageId !== '') $record->set('providerMessageId', substr($providerMessageId, 0, 64));
                }
            }
        } catch (Throwable) {
            $status = 'failed';
        }
        $record->set('status', $status);
        if ($this->entityManager !== null) $this->entityManager->saveEntity($record);
        return ['success' => $status === 'sent', 'status' => $status, 'id' => $record->getId()];
    }

    /**
     * Broadcast SMS campaign to a group of recipients with individualized variable rendering.
     *
     * @param list<array<string, mixed>> $recipients
     * @param array<string, mixed> $defaultVariables
     * @return array{
     *     total: int,
     *     sent: int,
     *     failed: int,
     *     results: list<array<string, mixed>>
     * }
     */
    public function sendCampaign(
        array $recipients,
        string $templateBody,
        array $defaultVariables = []
    ): array {
        $sentCount = 0;
        $failedCount = 0;
        $results = [];

        foreach ($recipients as $recipient) {
            if ($recipient instanceof \stdClass) $recipient = get_object_vars($recipient);
            if (!is_array($recipient)) $recipient = [];
            $phoneValue = $recipient['phoneNumber'] ?? $recipient['phone'] ?? '';
            $phone = is_string($phoneValue) ? $phoneValue : '';
            if ($phone === '') {
                $failedCount++;
                $results[] = [
                    'success' => false,
                    'status' => 'failed',
                    'phoneNumber' => '',
                    'message' => '',
                    'id' => null,
                    'error' => 'Missing phone number',
                ];
                continue;
            }

            $variables = $defaultVariables;
            foreach (['contactName' => $recipient['contactName'] ?? $recipient['name'] ?? null, 'accountName' => $recipient['accountName'] ?? null, 'dealName' => $recipient['dealName'] ?? null] as $key => $value) {
                if (is_scalar($value) && trim((string) $value) !== '') $variables[$key] = (string) $value;
            }

            $recipientVariables = $recipient['variables'] ?? null;
            if ($recipientVariables instanceof \stdClass) $recipientVariables = get_object_vars($recipientVariables);
            if (is_array($recipientVariables)) {
                $variables = array_merge($variables, $recipientVariables);
            }

            $renderedMessage = $this->renderTemplate($templateBody, $variables);
            $contactId = isset($recipient['contactId']) && is_string($recipient['contactId']) && trim($recipient['contactId']) !== ''
                ? trim($recipient['contactId'])
                : null;
            $opportunityId = isset($recipient['opportunityId']) && is_string($recipient['opportunityId']) && trim($recipient['opportunityId']) !== ''
                ? trim($recipient['opportunityId'])
                : null;

            $sendResult = $this->sendSms($phone, $renderedMessage, $contactId, $opportunityId);
            $results[] = $sendResult;

            if ($sendResult['success']) {
                $sentCount++;
            } else {
                $failedCount++;
            }
        }

        return [
            'total' => count($recipients),
            'sent' => $sentCount,
            'failed' => $failedCount,
            'results' => $results,
        ];
    }
}
