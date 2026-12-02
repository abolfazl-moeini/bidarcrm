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
use Espo\Modules\BidarSales\Services\CurrencyService;
use Espo\ORM\EntityManager;

final class PutCurrency implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?CurrencyService $currencyService = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem()) throw new Forbidden('Authenticated currency access is required.');
        $entity = $this->entityManager->getEntityById('BidarCurrency', (string) $request->getRouteParam('id'));
        if (!$entity) throw new NotFound('Currency was not found.');
        if (!$this->acl->checkEntityEdit($entity)) throw new Forbidden('Access denied to edit currency settings.');
        $data = (array) $request->getParsedBody();
        $allowed = ['name', 'code', 'exchangeRate', 'precision', 'isBase', 'isActive'];
        if (array_diff(array_keys($data), $allowed) !== []) throw new BadRequest('Currency payload contains unsupported fields.');
        $candidate = [
            'code' => $data['code'] ?? $entity->get('code'),
            'exchangeRate' => $data['exchangeRate'] ?? $entity->get('exchangeRate'),
            'precision' => $data['precision'] ?? $entity->get('precision'),
        ];
        try { $validated = ($this->currencyService ?? new CurrencyService())->validate($candidate); }
        catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        if (array_key_exists('name', $data)) {
            $name = trim((string) $data['name']);
            if ($name === '' || mb_strlen($name) > 80) throw new BadRequest('Currency name is required.');
            $entity->set('name', $name);
        }
        foreach ($validated as $field => $value) $entity->set($field, $value);
        if (array_key_exists('isActive', $data)) $entity->set('isActive', (bool) $data['isActive']);
        $hasBaseUpdate = array_key_exists('isBase', $data);
        $makeBase = (bool) ($data['isBase'] ?? false);
        $this->entityManager->getTransactionManager()->run(function () use ($entity, $makeBase, $hasBaseUpdate): void {
            if ($makeBase) {
                foreach ($this->entityManager->getRDBRepository('BidarCurrency')->where(['isBase' => true])->find() as $other) {
                    if ($other->getId() === $entity->getId()) continue;
                    $other->set('isBase', false);
                    $this->entityManager->saveEntity($other);
                }
            }
            if ($hasBaseUpdate) $entity->set('isBase', $makeBase);
            $this->entityManager->saveEntity($entity);
        });
        return ResponseComposer::json(['id' => $entity->getId(), 'code' => $validated['code'], 'isBase' => (bool) $entity->get('isBase')]);
    }
}
