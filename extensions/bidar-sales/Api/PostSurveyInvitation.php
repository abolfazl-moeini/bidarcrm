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
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\SurveyScoring;
use Espo\ORM\EntityManager;

final class PostSurveyInvitation implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?SurveyScoring $scoring = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem()) throw new Forbidden('Authenticated survey access is required.');
        $data = (array) $request->getParsedBody();
        $surveyId = trim((string) ($data['surveyId'] ?? ''));
        $contactId = trim((string) ($data['contactId'] ?? ''));
        if ($surveyId === '' || $contactId === '') throw new BadRequest('Survey and contact are required.');
        $survey = $this->entityManager->getEntityById('BidarSurvey', $surveyId);
        $contact = $this->entityManager->getEntityById('Contact', $contactId);
        if (!$survey || !$contact) throw new NotFound('Survey or contact was not found.');
        if (!$this->acl->checkEntityRead($survey) || !$this->acl->checkEntityRead($contact)) throw new Forbidden('Access denied to the survey or contact.');
        if ($survey->get('status') !== 'Active') throw new BadRequest('Only active surveys can be sent.');
        try { ($this->scoring ?? new SurveyScoring())->validateSurvey(['questions' => (array) $survey->get('questions')]); }
        catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }

        $token = bin2hex(random_bytes(32));
        $invitation = $this->entityManager->getNewEntity('BidarSurveyInvitation');
        if (!$this->acl->checkEntityCreate($invitation)) throw new Forbidden('Access denied to create a survey invitation.');
        $invitation->set('name', mb_substr((string) ($survey->get('name') ?? 'Survey') . ' — ' . (string) ($contact->get('name') ?? $contact->get('lastName') ?? 'Contact'), 0, 180));
        $invitation->set('tokenHash', hash('sha256', $token));
        $invitation->set('surveyId', $surveyId);
        $invitation->set('contactId', $contactId);
        $invitation->set('expiresAt', (new \DateTimeImmutable('+7 days'))->format('Y-m-d H:i:s'));
        $this->entityManager->saveEntity($invitation);

        return ResponseComposer::json(['id' => $invitation->getId(), 'token' => $token, 'url' => '/app/survey/' . $token, 'expiresInDays' => 7])->setStatus(201);
    }
}
