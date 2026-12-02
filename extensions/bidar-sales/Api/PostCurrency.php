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
use Espo\Modules\BidarSales\Services\CurrencyService;
use Espo\ORM\EntityManager;

final class PostCurrency implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null, private ?CurrencyService $currencyService = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || $this->user->isSystem() || !$this->acl->checkScope('BidarCurrency', 'create')) throw new Forbidden('Access denied to configure currencies.');
        $data = (array) $request->getParsedBody();
        $name = trim((string) ($data['name'] ?? ''));
        if ($name === '' || mb_strlen($name) > 80) throw new BadRequest('Currency name is required.');
        try { $currency = ($this->currencyService ?? new CurrencyService())->validate($data); }
        catch (\DomainException $exception) { throw new BadRequest($exception->getMessage()); }
        if ($this->entityManager->getRDBRepository('BidarCurrency')->where(['code' => $currency['code']])->findOne()) throw new BadRequest('Currency code already exists.');
        $entity = $this->entityManager->getNewEntity('BidarCurrency');
        if (!$this->acl->checkEntityCreate($entity)) throw new Forbidden('Access denied to create a currency.');
        $entity->set('name', $name);
        foreach ($currency as $field => $value) $entity->set($field, $value);
        $entity->set('isBase', (bool) ($data['isBase'] ?? false));
        $entity->set('isActive', (bool) ($data['isActive'] ?? true));
        $this->entityManager->getTransactionManager()->run(function () use ($entity): void {
            if ($entity->get('isBase')) $this->clearOtherBaseCurrencies(null);
            $this->entityManager->saveEntity($entity);
        });
        return ResponseComposer::json(['id' => $entity->getId(), 'name' => $name, 'code' => $currency['code'], 'isBase' => (bool) $entity->get('isBase')])->setStatus(201);
    }

    public function clearOtherBaseCurrencies(?string $exceptId): void
    {
        foreach ($this->entityManager->getRDBRepository('BidarCurrency')->where(['isBase' => true])->find() as $other) {
            if ($other->getId() === $exceptId) continue;
            $other->set('isBase', false);
            $this->entityManager->saveEntity($other);
        }
    }
}
