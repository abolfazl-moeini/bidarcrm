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
use Espo\Modules\BidarIran\Services\SmsCampaignService;
use Espo\ORM\EntityManager;

final class PostSmsApprovalReview implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?SmsCampaignService $service = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarSmsApproval', 'edit')) throw new Forbidden('SMS approval review access is restricted.');
        $id = (string) $request->getRouteParam('id');
        $approval = $this->entityManager->getEntityById('BidarSmsApproval', $id);
        if ($approval === null) throw new NotFound('SMS approval request not found.');
        if (!$this->acl->checkEntityEdit($approval)) throw new Forbidden('Access denied to review SMS approval.');
        if ($approval->get('status') !== 'pending') throw new BadRequest('SMS approval request has already been reviewed.');
        $data = $request->getParsedBody();
        if ($data instanceof \stdClass) $data = get_object_vars($data);
        if (!is_array($data) || !in_array($data['decision'] ?? null, ['approve', 'reject'], true)) throw new BadRequest('Decision must be approve or reject.');
        $approval->set('reviewedById', $this->user->getId());
        $approval->set('reviewNote', mb_substr(trim((string) ($data['reviewNote'] ?? '')), 0, 500));
        if ($data['decision'] === 'reject') {
            $approval->set('status', 'rejected');
            $this->entityManager->saveEntity($approval);
            return ResponseComposer::json(['success' => true, 'status' => 'rejected']);
        }

        $recipients = json_decode((string) $approval->get('recipientsJson'), true);
        if (!is_array($recipients) || !array_is_list($recipients)) throw new BadRequest('Stored SMS campaign recipients are invalid.');
        $result = ($this->service ?? new SmsCampaignService(null, $this->entityManager))->sendCampaign($recipients, (string) $approval->get('message'));
        $status = ($result['sent'] ?? 0) > 0 ? 'approved' : 'failed';
        $approval->set('status', $status);
        $approval->set('sentCount', (int) ($result['sent'] ?? 0));
        $approval->set('failedCount', (int) ($result['failed'] ?? 0));
        $this->entityManager->saveEntity($approval);
        return ResponseComposer::json(['success' => $status === 'approved', 'status' => $status, 'sent' => (int) ($result['sent'] ?? 0), 'failed' => (int) ($result['failed'] ?? 0)]);
    }
}
