<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

final class PostSmsLine implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem()) throw new Forbidden('SMS line settings access is restricted.');
        $body = $request->getParsedBody();
        if ($body instanceof \stdClass) $body = get_object_vars($body);
        if (!is_array($body)) throw new BadRequest('SMS line data must be an object.');
        $id = isset($body['id']) && is_string($body['id']) ? trim($body['id']) : '';
        $line = $id === '' ? null : $this->entityManager->getEntityById('BidarSmsLine', $id);
        if ($id !== '' && $line === null) throw new BadRequest('SMS line not found.');
        $scopeAction = $line === null ? 'create' : 'edit';
        if (!$this->acl->checkScope('BidarSmsLine', $scopeAction)) throw new Forbidden('SMS line settings access is restricted.');
        if ($line !== null && !$this->acl->checkEntityEdit($line)) throw new Forbidden('Access denied to edit SMS line.');
        if ($line === null) {
            $line = $this->entityManager->getNewEntity('BidarSmsLine');
            if (!$this->acl->checkEntityCreate($line)) throw new Forbidden('Access denied to create SMS line.');
        }

        $name = trim((string) ($body['name'] ?? $line->get('name') ?? ''));
        $provider = trim((string) ($body['provider'] ?? $line->get('provider') ?? 'Kavenegar'));
        $senderLine = trim((string) ($body['senderLine'] ?? $line->get('senderLine') ?? ''));
        $apiKey = trim((string) ($body['apiKey'] ?? ''));
        $isDefault = $body['isDefault'] ?? (bool) $line->get('isDefault');
        if ($name === '' || mb_strlen($name) > 100) throw new BadRequest('SMS line name is required and must be at most 100 characters.');
        if (!in_array($provider, ['Kavenegar', 'Mediana'], true)) throw new BadRequest('Unsupported SMS provider.');
        if (!is_bool($isDefault)) throw new BadRequest('isDefault must be boolean.');
        if ($apiKey !== '' && (strlen($apiKey) > 512 || preg_match('/[\r\n]/', $apiKey))) throw new BadRequest('Invalid API key.');
        if ($line->isNew() && $apiKey === '') throw new BadRequest('API key is required for a new SMS line.');

        $line->set('name', $name);
        $line->set('provider', $provider);
        $line->set('senderLine', $senderLine);
        $line->set('isDefault', $isDefault);
        if ($apiKey !== '') $line->set('apiKey', $apiKey);

        $this->entityManager->getTransactionManager()->run(function () use ($line, $isDefault): void {
            if ($isDefault) {
                // A new record has no ID yet; every other default line must be cleared.
                $lineId = $line->isNew() ? null : $line->getId();
                foreach ($this->entityManager->getRDBRepository('BidarSmsLine')->find() as $other) {
                    if ($lineId !== null && $other->getId() === $lineId) continue;
                    if (!$other->get('isDefault')) continue;
                    if (!$this->acl->checkEntityEdit($other)) throw new Forbidden('Access denied to update the current default SMS line.');
                    $other->set('isDefault', false);
                    $this->entityManager->saveEntity($other);
                }
            }
            $this->entityManager->saveEntity($line);
        });

        $key = (string) ($line->get('apiKey') ?? '');
        return ResponseComposer::json([
            'id' => $line->getId(),
            'name' => $name,
            'provider' => $provider,
            'senderLine' => $senderLine,
            'isDefault' => $isDefault,
            'hasApiKey' => $key !== '',
            'apiKeyMasked' => $key === '' ? '' : str_repeat('•', 8),
        ]);
    }
}
