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
use Espo\Entities\User;
use Espo\Modules\BidarSales\Services\SurveyScoring;
use Espo\ORM\EntityManager;

final class PostSurvey implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?SurveyScoring $scoring = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem()) throw new Forbidden('Authenticated survey access is required.');
        if (!$this->acl->checkScope('BidarSurvey', 'create')) throw new Forbidden('Access denied to create a survey.');
        $data = (array) $request->getParsedBody();
        $this->validatePayload($data);
        try { $data['questions'] = ($this->scoring ?? new SurveyScoring())->validateSurvey(['questions' => $data['questions']]); }
        catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        $survey = $this->entityManager->getNewEntity('BidarSurvey');
        if (!$this->acl->checkEntityCreate($survey)) throw new Forbidden('Access denied to create a survey.');
        $survey->set('name', trim((string) $data['name']));
        $survey->set('description', trim((string) ($data['description'] ?? '')));
        $survey->set('status', (string) ($data['status'] ?? 'Draft'));
        $survey->set('questions', $data['questions']);
        $this->entityManager->saveEntity($survey);
        return ResponseComposer::json(['id' => $survey->getId(), 'name' => $survey->get('name'), 'status' => $survey->get('status')])->setStatus(201);
    }

    /** @param array<string, mixed> $data */
    private function validatePayload(array $data): void
    {
        $unknown = array_diff(array_keys($data), ['name', 'description', 'status', 'questions']);
        if ($unknown !== []) throw new BadRequest('Survey payload contains unsupported fields.');
        $name = trim((string) ($data['name'] ?? ''));
        if ($name === '' || mb_strlen($name) > 150) throw new BadRequest('Survey name is required and must be at most 150 characters.');
        $status = (string) ($data['status'] ?? 'Draft');
        if (!in_array($status, ['Draft', 'Active', 'Archived'], true)) throw new BadRequest('Invalid survey status.');
        if (!isset($data['questions']) || !is_array($data['questions'])) throw new BadRequest('Survey questions are required.');
    }
}
