<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Controllers;

use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Controllers\Record;
use Espo\Core\Exceptions\Forbidden;
use stdClass;

class BidarUserApiKey extends Record
{
    public function getActionList(Request $request, Response $response): stdClass
    {
        throw new Forbidden('Use GET /BidarApiKey.');
    }

    public function getActionRead(Request $request, Response $response): stdClass
    {
        throw new Forbidden('Use GET /BidarApiKey.');
    }

    public function postActionCreate(Request $request, Response $response): stdClass
    {
        throw new Forbidden('Use POST /BidarApiKey.');
    }

    public function putActionUpdate(Request $request, Response $response): stdClass
    {
        throw new Forbidden('Direct modification is forbidden.');
    }

    public function patchActionUpdate(Request $request, Response $response): stdClass
    {
        throw new Forbidden('Direct modification is forbidden.');
    }

    public function deleteActionDelete(Request $request, Response $response): bool
    {
        throw new Forbidden('Use DELETE /BidarApiKey/:id.');
    }

    public function getActionListLinked(Request $request): stdClass
    {
        throw new Forbidden('Direct access is forbidden.');
    }

    public function postActionCreateLink(Request $request): bool
    {
        throw new Forbidden('Direct access is forbidden.');
    }

    public function deleteActionRemoveLink(Request $request): bool
    {
        throw new Forbidden('Direct access is forbidden.');
    }

    public function putActionFollow(Request $request): bool
    {
        throw new Forbidden('Direct access is forbidden.');
    }

    public function deleteActionUnfollow(Request $request): bool
    {
        throw new Forbidden('Direct access is forbidden.');
    }

    public function postActionGetDuplicateAttributes(Request $request): stdClass
    {
        throw new Forbidden('Direct access is forbidden.');
    }

    public function postActionRestoreDeleted(Request $request): bool
    {
        throw new Forbidden('Direct access is forbidden.');
    }
}
