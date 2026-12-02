<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\SurveyScoring;
use Espo\ORM\EntityManager;

final class GetSurveyResults implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?SurveyScoring $scoring = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem()) throw new Forbidden('Authenticated survey access is required.');
        $survey = $this->entityManager->getEntityById('BidarSurvey', (string) $request->getRouteParam('id'));
        if (!$survey) throw new NotFound('Survey was not found.');
        if (!$this->acl->checkEntityRead($survey)) throw new Forbidden('Access denied to this survey.');
        $rows = [];
        foreach ($this->entityManager->getRDBRepository('BidarSurveyResponse')->where(['surveyId' => $survey->getId()])->order('submittedAt', 'desc')->find() as $response) {
            if (!$this->acl->checkEntityRead($response)) throw new Forbidden('Access denied to a survey response.');
            $rows[] = ['id' => $response->getId(), 'contactId' => $response->get('contactId'), 'score' => (float) $response->get('score'), 'maxScore' => (float) $response->get('maxScore'), 'percentage' => (float) $response->get('percentage'), 'submittedAt' => $response->get('submittedAt')];
        }
        $aggregate = ($this->scoring ?? new SurveyScoring())->aggregate(['questions' => (array) $survey->get('questions')], $rows);
        return ResponseComposer::json(['surveyId' => $survey->getId(), 'name' => $survey->get('name'), 'aggregate' => $aggregate, 'list' => $rows]);
    }
}
