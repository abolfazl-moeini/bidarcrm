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
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\Modules\BidarIran\Services\SmsInboundRuleService;
use Espo\Modules\BidarIran\Support\IranPhoneNormalizer;
use Espo\ORM\EntityManager;

final class PostSmsInboundWebhook implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Container $container = null,
        private ?SmsInboundRuleService $ruleService = null,
        private ?SmsCampaignService $campaignService = null
    ) {}

    public function process(Request $request): Response
    {
        $em = $this->entityManager;
        if ($em === null && $this->container !== null && $this->container->has('entityManager')) {
            $em = $this->container->get('entityManager');
        }
        $integration = $em?->getEntityById('Integration', 'BidarSms');
        if ($em === null || $integration === null || $integration->get('enabled') !== true) {
            throw new Forbidden('SMS inbound webhook is not configured.');
        }

        $secret = (string) ($integration->get('hmacSecret') ?? '');
        $timestamp = $request->getHeader('X-Bidar-Sms-Timestamp');
        $signature = $request->getHeader('X-Bidar-Sms-Signature');
        $rawBody = $request->getBodyContents() ?? '';
        $body = self::toArray($request->getParsedBody());
        $signaturePayload = $rawBody;
        if ($body === [] && method_exists($request, 'getQueryParams')) {
            $body = $request->getQueryParams();
            $canonicalQuery = $body;
            ksort($canonicalQuery);
            $signaturePayload = http_build_query($canonicalQuery, '', '&', PHP_QUERY_RFC3986);
        }
        if ($secret === '' || $timestamp === null || $signature === null || !ctype_digit($timestamp) || abs(time() - (int) $timestamp) > 300) {
            throw new Forbidden('Invalid or expired SMS webhook signature.');
        }
        $expected = hash_hmac('sha256', $timestamp . '.' . $signaturePayload, $secret);
        $provided = preg_replace('/^sha256=/i', '', $signature) ?? '';
        if (!hash_equals($expected, $provided)) {
            throw new Forbidden('Invalid or expired SMS webhook signature.');
        }

        $phone = $body['phone'] ?? $body['sender'] ?? null;
        $text = $body['message'] ?? $body['text'] ?? null;
        $providerId = $body['messageId'] ?? $body['id'] ?? null;
        if (!is_string($phone) || trim($phone) === '' || strlen($phone) > 32 || !is_string($text) || trim($text) === '' || mb_strlen($text) > 2000) {
            throw new BadRequest('A valid sender phone and message text are required.');
        }
        if ($providerId !== null && (!is_string($providerId) || strlen($providerId) > 64)) {
            throw new BadRequest('Invalid provider message identifier.');
        }

        if (is_string($providerId) && trim($providerId) !== '') {
            $existing = $em->getRDBRepository('BidarSmsMessage')
                ->where(['providerMessageId' => trim($providerId), 'status' => 'received'])
                ->findOne();
            if ($existing !== null) {
                return ResponseComposer::json(['received' => true, 'duplicate' => true, 'replySent' => false]);
            }
        }

        $normalizer = new IranPhoneNormalizer();
        $normalizedPhone = $normalizer->toLocal($phone) ?? trim($phone);
        $rules = [];
        foreach ($em->getRDBRepository('BidarSmsRule')->find() as $rule) {
            $rules[] = [
                'keyword' => $rule->get('keyword'),
                'replyText' => $rule->get('replyText'),
                'matchType' => $rule->get('matchType'),
                'isActive' => $rule->get('isActive') !== false,
                'addSender' => $rule->get('addSender') === true,
            ];
        }
        $matchedRule = ($this->ruleService ?? new SmsInboundRuleService())->findMatchingRule($text, $rules);
        $contactId = null;
        if (($matchedRule['addSender'] ?? false) === true) {
            $contact = $em->getRDBRepository('Contact')->where(['phoneNumber' => $normalizedPhone])->findOne();
            if ($contact === null) {
                $contact = $em->getNewEntity('Contact');
                $contact->set('name', $normalizedPhone);
                $contact->set('phoneNumber', $normalizedPhone);
                $em->saveEntity($contact);
            }
            $contactId = $contact->getId();
        }
        $message = $em->getNewEntity('BidarSmsMessage');
        $message->set('phoneNumber', $normalizedPhone);
        $message->set('body', trim($text));
        $message->set('status', 'received');
        if (is_string($providerId) && trim($providerId) !== '') {
            $message->set('providerMessageId', trim($providerId));
        }
        if (is_string($contactId) && $contactId !== '') $message->set('contactId', $contactId);
        $em->saveEntity($message);
        $reply = trim((string) ($matchedRule['replyText'] ?? ''));
        $replySent = false;
        if ($reply !== '') {
            $result = ($this->campaignService ?? new SmsCampaignService(null, $em))->sendSms($normalizedPhone, $reply, $contactId);
            $replySent = ($result['success'] ?? false) === true;
        }
        $result = ['received' => true, 'duplicate' => false, 'replySent' => $replySent];
        if ($contactId !== null) $result['contactId'] = $contactId;
        return ResponseComposer::json($result);
    }

    /** @return array<string, mixed> */
    private static function toArray(mixed $value): array
    {
        if ($value instanceof \stdClass) $value = get_object_vars($value);
        return is_array($value) ? $value : [];
    }
}
