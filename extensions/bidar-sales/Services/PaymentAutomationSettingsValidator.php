<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use Espo\Core\Exceptions\BadRequest;

final class PaymentAutomationSettingsValidator
{
    /** @param array<string, mixed> $data
     *  @return array{followUpEnabled:bool,followUpDays:int,smsReminderEnabled:bool,smsReminderDays:int,smsReminderTemplate:string,gatewayEnabled:bool,zarinpalMerchantId:string,callbackUrl:string}
     */
    public function validate(array $data): array
    {
        $followUpDays = filter_var($data['followUpDays'] ?? null, FILTER_VALIDATE_INT);
        $smsReminderDays = filter_var($data['smsReminderDays'] ?? null, FILTER_VALIDATE_INT);
        $template = trim((string) ($data['smsReminderTemplate'] ?? ''));
        $followUpEnabled = $data['followUpEnabled'] ?? null;
        $smsReminderEnabled = $data['smsReminderEnabled'] ?? null;
        $gatewayEnabled = $data['gatewayEnabled'] ?? null;
        $merchantId = trim((string) ($data['zarinpalMerchantId'] ?? ''));
        $callbackUrl = trim((string) ($data['callbackUrl'] ?? ''));
        $callbackIsHttps = filter_var($callbackUrl, FILTER_VALIDATE_URL) !== false && str_starts_with($callbackUrl, 'https://');
        if (!is_bool($followUpEnabled) || !is_bool($smsReminderEnabled) || !is_bool($gatewayEnabled) || $followUpDays === false || $followUpDays < 1 || $followUpDays > 30 || $smsReminderDays === false || $smsReminderDays < 0 || $smsReminderDays > 30 || mb_strlen($template) > 500 || ($smsReminderEnabled && $template === '') || mb_strlen($merchantId) > 36 || mb_strlen($callbackUrl) > 255 || ($gatewayEnabled && ($merchantId === '' || !$callbackIsHttps))) {
            throw new BadRequest('Payment reminder settings are invalid.');
        }
        return ['followUpEnabled' => $followUpEnabled, 'followUpDays' => $followUpDays, 'smsReminderEnabled' => $smsReminderEnabled, 'smsReminderDays' => $smsReminderDays, 'smsReminderTemplate' => $template, 'gatewayEnabled' => $gatewayEnabled, 'zarinpalMerchantId' => $merchantId, 'callbackUrl' => $callbackUrl];
    }
}
