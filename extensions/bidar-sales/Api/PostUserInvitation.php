<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\Modules\BidarSales\Services\UserInvitationService;
use Espo\ORM\EntityManager;

final class PostUserInvitation implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Acl $acl = null,
        private ?SmsCampaignService $sms = null,
        private ?UserInvitationService $service = null
    ) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->acl->check('User', 'edit')) {
            throw new Forbidden('Only administrators can invite users.');
        }
        $body = $request->getParsedBody();
        if ($body instanceof \stdClass) $body = get_object_vars($body);
        if (!is_array($body)) throw new BadRequest('Invitation details are required.');
        $userId = trim((string) ($body['userId'] ?? ''));
        $phone = trim((string) ($body['phoneNumber'] ?? ''));
        if ($userId === '' || $phone === '') throw new BadRequest('User and mobile number are required.');
        $user = $this->entityManager->getEntityById('User', $userId);
        if (!$user || $user->get('isActive') !== false) throw new BadRequest('An existing inactive user is required.');
        if (!$this->acl->checkEntityEdit($user)) throw new Forbidden('Access denied to invite this user.');

        $service = $this->service ?? new UserInvitationService();
        $code = $service->generateCode();
        $invite = $this->entityManager->getNewEntity('BidarUserInvitation');
        $invite->set('name', mb_substr('Invitation for ' . (string) ($user->get('name') ?? $userId), 0, 180));
        $invite->set('phoneNumber', $phone);
        $invite->set('userId', $userId);
        $invite->set('codeHash', $service->hashCode($code));
        $invite->set('expiresAt', date('Y-m-d H:i:s', time() + 600));
        $this->entityManager->saveEntity($invite);

        $activationId = (string) $invite->getId();
        $result = ($this->sms ?? new SmsCampaignService(null, $this->entityManager))->sendSms($phone, 'کد فعال‌سازی دیدار: ' . $code . ' | شناسه دعوت: ' . $activationId . ' | در صفحه /app/activate/' . $activationId . ' وارد کنید.');
        if (!$result['success']) throw new BadRequest('The activation code could not be sent.');

        return ResponseComposer::json(['id' => $activationId, 'url' => '/app/activate/' . $activationId, 'expiresIn' => 600])->setStatus(201);
    }
}
