<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Services;

use Espo\Modules\BidarIran\Sms\DirectSmsSender;
use Espo\Modules\BidarIran\Sms\KavenegarSender;
use Espo\Modules\BidarIran\Sms\MedianaSender;
use Espo\ORM\EntityManager;

final class SmsSenderFactory
{
    public function create(?EntityManager $entityManager = null): DirectSmsSender
    {
        if ($entityManager !== null) {
            try {
                $line = $entityManager->getRDBRepository('BidarSmsLine')->where(['isDefault' => true])->findOne();
                if ($line !== null) {
                    $provider = (string) ($line->get('provider') ?? 'Kavenegar');
                    $apiKey = (string) ($line->get('apiKey') ?? '');
                    $senderLine = (string) ($line->get('senderLine') ?? '');
                    if ($provider === 'Mediana') return new MedianaSender($apiKey, $senderLine, null, null, $entityManager);
                    if ($provider === 'Kavenegar') return new KavenegarSender($apiKey, $senderLine, null, null, $entityManager);
                }
            } catch (\Throwable) {
                // Keep compatibility with installations that do not yet have SMS line metadata.
            }
        }

        return new KavenegarSender(null, null, null, null, $entityManager);
    }
}
