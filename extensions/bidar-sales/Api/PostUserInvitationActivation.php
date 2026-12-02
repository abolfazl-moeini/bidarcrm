<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\NotFound;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Utils\PasswordHash;
use Espo\Modules\BidarSales\Services\UserInvitationService;
use Espo\Tools\UserSecurity\Password\Checker as PasswordChecker;
use Espo\ORM\EntityManager;

final class PostUserInvitationActivation implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?UserInvitationService $service = null,
        private ?PasswordHash $passwordHash = null,
        private ?PasswordChecker $passwordChecker = null
    ) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager) throw new NotFound('Invitation is unavailable.');
        $invitation = $this->entityManager->getEntityById('BidarUserInvitation', (string) $request->getRouteParam('id'));
        if (!$invitation || $invitation->get('usedAt') || (int) ($invitation->get('failedAttempts') ?? 0) >= 5) {
            throw new NotFound('Invitation is unavailable.');
        }
        $body = $request->getParsedBody();
        if ($body instanceof \stdClass) $body = get_object_vars($body);
        if (!is_array($body)) throw new BadRequest('Activation details are required.');
        $code = is_string($body['code'] ?? null) ? $body['code'] : '';
        $password = is_string($body['password'] ?? null) ? $body['password'] : '';
        if (strlen($password) < 12) throw new BadRequest('Password must contain at least 12 characters.');
        if ($this->passwordChecker && !$this->passwordChecker->checkStrength($password)) throw new Forbidden('Password is weak.');
        $expiresAt = strtotime((string) $invitation->get('expiresAt')) ?: 0;
        $service = $this->service ?? new UserInvitationService();
        if (!$service->verifyCode($code, (string) $invitation->get('codeHash'), $expiresAt)) {
            $invitation->set('failedAttempts', (int) ($invitation->get('failedAttempts') ?? 0) + 1);
            $this->entityManager->saveEntity($invitation);
            throw new BadRequest('Activation code is invalid or expired.');
        }
        if (!$this->passwordHash) throw new NotFound('Password activation is unavailable.');
        $user = $this->entityManager->getEntityById('User', (string) $invitation->get('userId'));
        if (!$user || $user->get('isActive') !== false) throw new NotFound('Invitation is unavailable.');
        $user->set('password', $this->passwordHash->hash($password));
        $user->set('isActive', true);
        $invitation->set('usedAt', date('Y-m-d H:i:s'));
        $this->entityManager->getTransactionManager()->run(function () use ($user, $invitation): void {
            $this->entityManager->saveEntity($user);
            $this->entityManager->saveEntity($invitation);
        });
        return ResponseComposer::json(['activated' => true]);
    }
}
