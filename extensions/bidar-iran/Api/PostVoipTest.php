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
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\Modules\BidarIran\Support\IranPhoneNormalizer;
use Espo\ORM\EntityManager;

final class PostVoipTest implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'read')) throw new Forbidden('VoIP test calls are restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarVoip');
        if (!$integration) throw new NotFound('VoIP integration has not been initialized.');
        if (!$this->acl->checkEntityRead($integration) || !$this->acl->checkScope('Contact', 'read')) throw new Forbidden('Access denied to test VoIP lookup.');
        if (!$integration->get('enabled')) throw new Forbidden('VoIP integration is disabled.');
        $data = (array) $request->getParsedBody();
        $phone = trim((string) ($data['phone'] ?? ''));
        if ($phone === '' || strlen($phone) > 32) throw new BadRequest('A valid phone number is required.');
        $normalizer = new IranPhoneNormalizer();
        $candidates = array_values(array_unique(array_filter([$normalizer->toE164($phone), $normalizer->toLocal($phone), $phone])));
        $contact = $this->entityManager->getRDBRepository('Contact')->where(['phoneNumber' => $candidates])->findOne();
        if (!$contact) return ResponseComposer::json(['found' => false, 'callerName' => 'مخاطب ناشناس', 'callerPhone' => $phone]);
        if (!$this->acl->checkEntityRead($contact)) throw new Forbidden('Access denied to the matched contact.');
        return ResponseComposer::json(['found' => true, 'callerName' => (string) ($contact->get('name') ?? 'مخاطب'), 'callerPhone' => $phone, 'companyName' => $contact->get('accountName'), 'contactId' => $contact->getId()]);
    }
}
