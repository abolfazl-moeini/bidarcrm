<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Acl;
use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\ORM\EntityManager;

/** ACL-checked survey list and a contact's response history for CRM screens. */
final class GetSurveyAdminData implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem()) throw new Forbidden('Authenticated survey access is required.');
        if (!$this->acl->checkScope('BidarSurvey', 'read')) throw new Forbidden('Access denied to read surveys.');

        $surveys = [];
        foreach ($this->entityManager->getRDBRepository('BidarSurvey')->find() as $survey) {
            if (!$this->acl->checkEntityRead($survey)) continue;
            $surveys[] = ['id' => $survey->getId(), 'name' => $survey->get('name'), 'status' => $survey->get('status'), 'description' => $survey->get('description'), 'questions' => $survey->get('questions'), 'responseCount' => (int) $survey->get('responseCount')];
        }

        $contactId = trim((string) $request->getQueryParam('contactId'));
        $responses = [];
        if ($contactId !== '') {
            if (!$this->acl->checkScope('BidarSurveyResponse', 'read')) throw new Forbidden('Access denied to read survey responses.');
            foreach ($this->entityManager->getRDBRepository('BidarSurveyResponse')->where(['contactId' => $contactId])->limit(50)->find() as $response) {
                if (!$this->acl->checkEntityRead($response)) continue;
                $responses[] = ['id' => $response->getId(), 'surveyId' => $response->get('surveyId'), 'contactId' => $response->get('contactId'), 'score' => (float) $response->get('score'), 'maxScore' => (float) $response->get('maxScore'), 'percentage' => (float) $response->get('percentage'), 'submittedAt' => $response->get('submittedAt')];
            }
        }
        return ResponseComposer::json(['list' => $surveys, 'responses' => $responses]);
    }
}
