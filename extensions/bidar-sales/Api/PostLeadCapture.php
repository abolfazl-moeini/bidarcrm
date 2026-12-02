<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Container;
use Espo\Core\Exceptions\BadRequest;
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\ORM\EntityManager;

/**
 * Public (unauthenticated) web lead-capture endpoint for embedded BidarCRM forms.
 */
class PostLeadCapture implements Action
{
    public function __construct(
        private ?EntityManager $entityManager = null,
        private ?Container $container = null
    ) {}

    public function process(Request $request): Response
    {
        $data = $request->getParsedBody();
        if (is_object($data)) {
            $data = (array) $data;
        }
        if (!is_array($data)) {
            throw new BadRequest('Invalid lead payload.');
        }

        $name = trim((string) ($data['name'] ?? $data['lastName'] ?? ''));
        $phone = trim((string) ($data['phoneNumber'] ?? $data['phone'] ?? ''));
        $externalId = trim((string) ($data['externalId'] ?? ''));
        if ($name === '' || $phone === '') {
            throw new BadRequest('نام و شماره تماس الزامی است.');
        }
        if ($externalId !== '' && (strlen($externalId) > 80 || preg_match('/^[A-Za-z0-9._:-]+$/', $externalId) !== 1)) throw new BadRequest('Invalid external lead identifier.');

        $em = $this->resolveEntityManager();
        if ($em === null) {
            throw new BadRequest('EntityManager is unavailable.');
        }

        if ($externalId !== '') {
            $existing = $em->getRDBRepository('Lead')->where(['expoSyncId' => $externalId])->findOne();
            if ($existing !== null) return ResponseComposer::json(['id' => $existing->getId(), 'name' => $name, 'status' => 'New', 'duplicate' => true]);
        }

        $parts = preg_split('/\s+/u', $name, 2) ?: [$name];
        $firstName = count($parts) > 1 ? $parts[0] : '';
        $lastName = count($parts) > 1 ? $parts[1] : $parts[0];

        $lead = $em->getNewEntity('Lead');
        EntityFieldSetter::set($lead, [
            'firstName' => $firstName,
            'lastName' => $lastName,
            'phoneNumber' => mb_substr($phone, 0, 40),
            'emailAddress' => $this->nullableTrim($data['emailAddress'] ?? $data['email'] ?? null, 120),
            'accountName' => $this->nullableTrim($data['accountName'] ?? null, 120),
            'description' => $this->nullableTrim($data['description'] ?? null, 2000),
            'status' => 'New',
            'source' => 'Web Site',
            'expoSyncId' => $externalId !== '' ? $externalId : null,
        ]);
        try {
            $em->saveEntity($lead);
        } catch (\Throwable $exception) {
            if ($externalId !== '') {
                $existing = $em->getRDBRepository('Lead')->where(['expoSyncId' => $externalId])->findOne();
                if ($existing !== null) return ResponseComposer::json(['id' => $existing->getId(), 'name' => $name, 'status' => 'New', 'duplicate' => true]);
            }
            throw $exception;
        }

        return ResponseComposer::json([
            'id' => $lead->getId(),
            'name' => $name,
            'status' => 'New',
            'duplicate' => false,
        ])->setStatus(201);
    }

    private function nullableTrim(mixed $value, int $maxLen): ?string
    {
        if (!is_string($value)) {
            return null;
        }
        $trimmed = trim($value);
        return $trimmed === '' ? null : mb_substr($trimmed, 0, $maxLen);
    }

    private function resolveEntityManager(): ?EntityManager
    {
        if ($this->entityManager !== null) {
            return $this->entityManager;
        }
        if ($this->container !== null && $this->container->has('entityManager')) {
            /** @var EntityManager */
            return $this->container->get('entityManager');
        }
        return null;
    }
}
