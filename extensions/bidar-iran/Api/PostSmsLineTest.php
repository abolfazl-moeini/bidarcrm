<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Api;

use Closure;
use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarIran\Sms\KavenegarSender;
use Espo\Modules\BidarIran\Sms\MedianaSender;
use Espo\Modules\BidarIran\Support\IranPhoneNormalizer;
use Espo\ORM\EntityManager;

final class PostSmsLineTest implements Action
{
    /** @param ?Closure(string, string, string, string, string): bool $dispatcher */
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?Closure $dispatcher = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarSmsLine', 'read')) throw new Forbidden('SMS line test access is restricted.');
        $body = $request->getParsedBody();
        if ($body instanceof \stdClass) $body = get_object_vars($body);
        if (!is_array($body)) throw new BadRequest('SMS line test data must be an object.');
        $id = isset($body['id']) && is_string($body['id']) ? trim($body['id']) : '';
        $phone = isset($body['phone']) && is_string($body['phone']) ? trim($body['phone']) : '';
        if ($id === '') throw new BadRequest('SMS line identifier is required.');
        $normalizedPhone = (new IranPhoneNormalizer())->toLocalMobile($phone);
        if ($normalizedPhone === null) throw new BadRequest('A valid Iranian mobile phone is required.');
        $line = $this->entityManager->getEntityById('BidarSmsLine', $id);
        if ($line === null) throw new BadRequest('SMS line not found.');
        if (!$this->acl->checkEntityRead($line)) throw new Forbidden('Access denied to test SMS line.');
        $provider = (string) ($line->get('provider') ?? '');
        $apiKey = (string) ($line->get('apiKey') ?? '');
        $senderLine = (string) ($line->get('senderLine') ?? '');
        if ($apiKey === '' || !in_array($provider, ['Kavenegar', 'Mediana'], true)) throw new BadRequest('The SMS line is not configured for sending.');
        $message = 'BidarCRM test SMS';
        try {
            if ($this->dispatcher !== null) {
                $success = ($this->dispatcher)($provider, $apiKey, $senderLine, $normalizedPhone, $message);
            } else {
                $sender = $provider === 'Mediana'
                    ? new MedianaSender($apiKey, $senderLine)
                    : new KavenegarSender($apiKey, $senderLine);
                $success = $sender->sendDirect($normalizedPhone, $message);
            }
        } catch (\Throwable $error) {
            // A test send must answer cleanly even with invalid provider credentials:
            // report the failure instead of surfacing a 500. Never leak the API key.
            $detail = str_replace($apiKey, '***', $error->getMessage());
            return ResponseComposer::json(['success' => false, 'provider' => $provider, 'error' => $detail]);
        }
        return ResponseComposer::json(['success' => $success, 'provider' => $provider]);
    }
}
