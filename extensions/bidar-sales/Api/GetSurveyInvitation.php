<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\NotFound;
use Espo\Modules\BidarSales\Services\SurveyScoring;
use Espo\ORM\EntityManager;

final class GetSurveyInvitation implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?SurveyScoring $scoring = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager) throw new NotFound('Survey is unavailable.');
        $invitation = $this->findInvitation((string) $request->getRouteParam('token'));
        $survey = $this->entityManager->getEntityById('BidarSurvey', (string) $invitation->get('surveyId'));
        if (!$survey || $survey->get('status') !== 'Active') throw new NotFound('Survey is unavailable.');
        try { $definitions = ($this->scoring ?? new SurveyScoring())->validateSurvey(['questions' => $survey->get('questions')]); }
        catch (\DomainException $exception) { throw new NotFound('Survey is unavailable.'); }
        $questions = [];
        foreach ($definitions as $question) {
            $options = [];
            foreach ((array) ($question['options'] ?? []) as $option) {
                $options[] = ['id' => (string) ($option['id'] ?? ''), 'label' => (string) ($option['label'] ?? '')];
            }
            $questions[] = ['id' => (string) ($question['id'] ?? ''), 'prompt' => (string) ($question['prompt'] ?? ''), 'required' => (bool) ($question['required'] ?? true), 'options' => $options];
        }
        return ResponseComposer::json(['name' => $survey->get('name'), 'questions' => $questions]);
    }

    /** @return \Espo\ORM\Entity */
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
