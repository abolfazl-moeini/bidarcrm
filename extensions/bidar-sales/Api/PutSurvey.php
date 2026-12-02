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

final class PutSurvey implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?SurveyScoring $scoring = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem()) throw new Forbidden('Authenticated survey access is required.');
        $survey = $this->entityManager->getEntityById('BidarSurvey', (string) $request->getRouteParam('id'));
        if (!$survey) throw new NotFound('Survey was not found.');
        if (!$this->acl->checkEntityEdit($survey)) throw new Forbidden('Access denied to edit this survey.');
        $data = (array) $request->getParsedBody();
        $unknown = array_diff(array_keys($data), ['name', 'description', 'status', 'questions']);
        if ($unknown !== []) throw new BadRequest('Survey payload contains unsupported fields.');
        $name = trim((string) ($data['name'] ?? $survey->get('name') ?? ''));
        $status = (string) ($data['status'] ?? $survey->get('status') ?? 'Draft');
        $questions = $data['questions'] ?? $survey->get('questions');
        if ($name === '' || mb_strlen($name) > 150 || !in_array($status, ['Draft', 'Active', 'Archived'], true) || !is_array($questions)) throw new BadRequest('Survey name, status, and questions are invalid.');
        try { ($this->scoring ?? new SurveyScoring())->validateSurvey(['questions' => $questions]); }
        catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        $survey->set('name', $name);
        if (array_key_exists('description', $data)) $survey->set('description', trim((string) $data['description']));
        $survey->set('status', $status);
        $survey->set('questions', $questions);
        $this->entityManager->saveEntity($survey);
        return ResponseComposer::json(['id' => $survey->getId(), 'name' => $name, 'status' => $status]);
    }
}
