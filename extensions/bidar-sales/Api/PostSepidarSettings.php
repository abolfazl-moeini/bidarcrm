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
use Espo\Modules\BidarSales\Services\EntityFieldSetter;
use Espo\Modules\BidarSales\Services\SepidarStockClient;
use Espo\ORM\EntityManager;

final class PostSepidarSettings implements Action
{
    public function __construct(private ?EntityManager $entityManager = null, private ?Acl $acl = null, private ?User $user = null) {}

    public function process(Request $request): Response
    {
        if (!$this->entityManager || !$this->acl || !$this->user || !$this->acl->checkScope('Integration', 'edit')) throw new Forbidden('ERP settings access is restricted.');
        $integration = $this->entityManager->getEntityById('Integration', 'BidarSepidar');
        if (!$integration) throw new NotFound('ERP integration is not initialized.');
        if (!$this->acl->checkEntityEdit($integration)) throw new Forbidden('Access denied to ERP settings.');
        $data = (array) $request->getParsedBody();
        if (!is_bool($data['enabled'] ?? null)) throw new BadRequest('Enabled must be boolean.');
        $host = trim((string) ($data['host'] ?? ''));
        $port = filter_var($data['port'] ?? null, FILTER_VALIDATE_INT);
        $path = trim((string) ($data['endpointPath'] ?? ''));
        $username = trim((string) ($data['username'] ?? ''));
        $secret = trim((string) ($data['password'] ?? ''));
        $fields = [];
        foreach (['skuField', 'quantityField'] as $key) {
            $fields[$key] = trim((string) ($data[$key] ?? ''));
            if ($fields[$key] === '' || preg_match('/^[A-Za-z][A-Za-z0-9_]{0,63}$/', $fields[$key]) !== 1) throw new BadRequest('ERP response field mapping is invalid.');
        }
        $fields['minimumField'] = trim((string) ($data['minimumField'] ?? ''));
        if ($fields['minimumField'] !== '' && preg_match('/^[A-Za-z][A-Za-z0-9_]{0,63}$/', $fields['minimumField']) !== 1) throw new BadRequest('ERP minimum field mapping is invalid.');
        try {
            if ($data['enabled']) {
                (new SepidarStockClient())->validate($host, (int) $port, $path);
                if ($username === '' || ($secret === '' && (string) $integration->get('password') === '')) throw new \DomainException('ERP credentials are required.');
            }
        } catch (\DomainException $exception) {
            throw new BadRequest($exception->getMessage());
        }
        EntityFieldSetter::set($integration, ['enabled' => $data['enabled'], 'host' => $host, 'port' => (int) $port, 'username' => $username, 'endpointPath' => $path, ...$fields]);
        if ($secret !== '') $integration->set('password', $secret);
        $this->entityManager->saveEntity($integration);
        return ResponseComposer::json(['success' => true, 'enabled' => $data['enabled'], 'hasPassword' => $secret !== '' || (string) $integration->get('password') !== '', 'passwordMasked' => '••••••••']);
    }
}
