<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

final class GetSmsLines implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarSmsLine', 'read')) {
            throw new Forbidden('SMS line settings access is restricted.');
        }
        $list = [];
        foreach ($this->entityManager->getRDBRepository('BidarSmsLine')->find() as $line) {
            if (!$this->acl->checkEntityRead($line)) continue;
            $key = (string) ($line->get('apiKey') ?? '');
            $list[] = [
                'id' => $line->getId(),
                'name' => (string) $line->get('name'),
                'provider' => (string) $line->get('provider'),
                'senderLine' => (string) ($line->get('senderLine') ?? ''),
                'isDefault' => (bool) $line->get('isDefault'),
                'hasApiKey' => $key !== '',
                'apiKeyMasked' => $key === '' ? '' : str_repeat('•', 8),
            ];
        }
        usort($list, static fn (array $left, array $right): int => ($right['isDefault'] <=> $left['isDefault']) ?: strcmp($left['name'], $right['name']));
        return ResponseComposer::json(['list' => $list]);
    }
}
