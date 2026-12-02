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
use Espo\ORM\EntityManager;

final class PostReservationContactLink implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Contact', 'edit') || !$this->acl->checkScope('Integration', 'read')) throw new Forbidden('Personal reservation links are restricted.');
        $contact = $this->entityManager->getEntityById('Contact', (string) $request->getRouteParam('id'));
        if (!$contact || !$this->acl->checkEntityRead($contact) || !$this->acl->checkEntityEdit($contact)) throw new Forbidden('Access to this contact is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarReservation');
        if (!$integration || !$integration->get('enabled') || strlen((string) $integration->get('publicToken')) !== 64) throw new NotFound('Public reservations are not enabled.');
        $token = trim((string) ($contact->get('reservationToken') ?? ''));
        if (strlen($token) !== 64 || !ctype_xdigit($token)) {
            $token = bin2hex(random_bytes(32));
            $contact->set('reservationToken', $token);
            $this->entityManager->saveEntity($contact);
        }
        return ResponseComposer::json(['url' => '/app/reserve/' . $integration->get('publicToken') . '?contact=' . $token]);
    }
}
