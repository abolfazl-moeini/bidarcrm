<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Sms;

use Espo\Core\Sms\Sender;

interface DirectSmsSender extends Sender
{
    public function sendDirect(string $phone, string $message): bool;
}
