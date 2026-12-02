<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Container;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;
use Espo\ORM\EntityManager;

final class PostSmsDeliveryWebhook implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Container $container = null) {}

    public function process(Request $request): Response
    {
        $em = $this->entityManager;
        if ($em === null && $this->container !== null && $this->container->has('entityManager')) $em = $this->container->get('entityManager');
        $integration = $em?->getEntityById('Integration', 'BidarSms');
        if ($em === null || $integration === null || $integration->get('enabled') !== true) throw new Forbidden('SMS delivery webhook is not configured.');
        $secret = (string) ($integration->get('hmacSecret') ?? '');
        $timestamp = $request->getHeader('X-Bidar-Sms-Timestamp');
        $signature = $request->getHeader('X-Bidar-Sms-Signature');
        $rawBody = $request->getBodyContents() ?? '';
        if ($secret === '' || $timestamp === null || $signature === null || !ctype_digit($timestamp) || abs(time() - (int) $timestamp) > 300) throw new Forbidden('Invalid or expired SMS delivery signature.');
        $expected = hash_hmac('sha256', $timestamp . '.' . $rawBody, $secret);
        $provided = preg_replace('/^sha256=/i', '', $signature) ?? '';
        if (!hash_equals($expected, $provided)) throw new Forbidden('Invalid or expired SMS delivery signature.');

        $body = $request->getParsedBody();
        if ($body instanceof \stdClass) $body = get_object_vars($body);
        if (!is_array($body)) throw new BadRequest('SMS delivery receipt must be an object.');
        $providerMessageId = $body['providerMessageId'] ?? $body['messageId'] ?? $body['id'] ?? null;
        $providerStatus = is_string($body['status'] ?? null) ? mb_strtolower(trim($body['status'])) : '';
        if (!is_string($providerMessageId) || trim($providerMessageId) === '' || strlen($providerMessageId) > 64) throw new BadRequest('A valid provider message identifier is required.');
        $status = match ($providerStatus) {
            'delivered', 'delivered-to-phone', 'success', 'successful' => 'delivered',
            'failed', 'undelivered', 'rejected', 'error' => 'failed',
            default => throw new BadRequest('Unsupported SMS delivery status.'),
        };
        $message = $em->getRDBRepository('BidarSmsMessage')->where(['providerMessageId' => trim($providerMessageId)])->findOne();
        if ($message === null) throw new NotFound('SMS message not found.');
        if ($message->get('status') !== 'sent') return ResponseComposer::json(['updated' => false, 'status' => (string) $message->get('status')]);
        $message->set('status', $status);
        $em->saveEntity($message);
        return ResponseComposer::json(['updated' => true, 'status' => $status]);
    }
}
