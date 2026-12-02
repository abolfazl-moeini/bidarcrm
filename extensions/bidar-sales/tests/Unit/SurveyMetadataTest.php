<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use PHPUnit\Framework\TestCase;

final class SurveyMetadataTest extends TestCase
{
    public function testSurveyDefinitionsKeepResponsesPrivateAndInvitationTokensUnexposed(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata';
        foreach (['BidarSurvey', 'BidarSurveyInvitation', 'BidarSurveyResponse'] as $entity) {
            $definition = json_decode((string) file_get_contents("{$root}/entityDefs/{$entity}.json"), true);
            $scope = json_decode((string) file_get_contents("{$root}/scopes/{$entity}.json"), true);
            $this->assertIsArray($definition, "{$entity} entity definition must be valid JSON.");
            $this->assertIsArray($scope, "{$entity} scope must be valid JSON.");
            $this->assertTrue($scope['acl'] ?? false, "{$entity} must have ACL.");
            $this->assertFalse($scope['aclPortal'] ?? true, "{$entity} must not be exposed to portal users.");
        }
        $invitation = json_decode((string) file_get_contents("{$root}/entityDefs/BidarSurveyInvitation.json"), true);
        $this->assertTrue($invitation['fields']['tokenHash']['readOnly'] ?? false);

        $routes = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Resources/routes.json'), true);
        $public = array_values(array_filter($routes, static fn (array $route): bool => str_starts_with((string) ($route['route'] ?? ''), '/BidarSurveyPublic/')));
        $this->assertCount(2, $public);
        $this->assertCount(2, array_filter($public, static fn (array $route): bool => ($route['noAuth'] ?? false) === true));
        $this->assertContains(['route' => '/BidarSurvey', 'method' => 'post', 'actionClassName' => 'Espo\\Modules\\BidarSales\\Api\\PostSurvey'], $routes);
        $this->assertContains(['route' => '/BidarSurvey/:id', 'method' => 'put', 'actionClassName' => 'Espo\\Modules\\BidarSales\\Api\\PutSurvey'], $routes);
        $this->assertContains(['route' => '/BidarSurveyAdmin', 'method' => 'get', 'actionClassName' => 'Espo\\Modules\\BidarSales\\Api\\GetSurveyAdminData'], $routes);
    }
}
