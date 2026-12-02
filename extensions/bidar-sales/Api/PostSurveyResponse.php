<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\NotFound;
use Espo\Modules\BidarSales\Services\SurveyScoring;
use Espo\ORM\EntityManager;

final class PostSurveyResponse implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?SurveyScoring $scoring = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager) throw new NotFound('Survey is unavailable.');
        $token = (string) $request->getRouteParam('token');
        $invitation = $this->findInvitation($token);
        $survey = $this->entityManager->getEntityById('BidarSurvey', (string) $invitation->get('surveyId'));
        if (!$survey || $survey->get('status') !== 'Active') throw new NotFound('Survey is unavailable.');
        $body = (array) $request->getParsedBody();
        $answers = $body['answers'] ?? null;
        if (is_object($answers)) $answers = get_object_vars($answers);
        if (!is_array($answers)) throw new BadRequest('Survey answers are required.');
        try {
            $result = ($this->scoring ?? new SurveyScoring())->score(['questions' => (array) $survey->get('questions')], $answers);
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }
        $response = $this->entityManager->getNewEntity('BidarSurveyResponse');
        $response->set('name', mb_substr((string) ($survey->get('name') ?? 'Survey') . ' response', 0, 180));
        $response->set('surveyId', (string) $survey->getId());
        $response->set('contactId', (string) $invitation->get('contactId'));
        $response->set('invitationId', (string) $invitation->getId());
        $response->set('answers', $answers);
        foreach ($result as $field => $value) $response->set($field, $value);
        $response->set('submittedAt', date('Y-m-d H:i:s'));
        $invitation->set('usedAt', date('Y-m-d H:i:s'));
        $this->entityManager->getTransactionManager()->run(function () use ($response, $invitation): void {
            $this->entityManager->saveEntity($response);
            $this->entityManager->saveEntity($invitation);
        });
        return ResponseComposer::json(['id' => $response->getId(), ...$result])->setStatus(201);
    }

    private function findInvitation(string $token): \Espo\ORM\Entity
    {
        if (strlen($token) !== 64 || !ctype_xdigit($token)) throw new NotFound('Survey invitation was not found.');
        $invitation = $this->entityManager?->getRDBRepository('BidarSurveyInvitation')->where(['tokenHash' => hash('sha256', $token), 'usedAt' => null])->findOne();
        if (!$invitation) throw new NotFound('Survey invitation was not found or has already been used.');
        $expiresAt = $invitation->get('expiresAt');
        if (is_string($expiresAt) && $expiresAt !== '' && new \DateTimeImmutable($expiresAt) < new \DateTimeImmutable()) throw new NotFound('Survey invitation has expired.');
        return $invitation;
    }
}
