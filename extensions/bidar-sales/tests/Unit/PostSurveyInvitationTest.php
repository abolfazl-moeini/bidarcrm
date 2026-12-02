<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostSurveyInvitation;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class PostSurveyInvitationTest extends TestCase
{
    public function testInvitationRequiresReadAccessToBothSurveyAndContactAndStoresOnlyTokenHash(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $survey = $this->createMock(Entity::class);
        $questions = [['id' => 'q1', 'prompt' => 'رضایت؟', 'required' => true, 'options' => [['id' => 'no', 'label' => 'خیر', 'score' => 0], ['id' => 'yes', 'label' => 'بله', 'score' => 1]]]];
        $survey->method('get')->willReturnMap([['status', 'Active'], ['questions', $questions], ['name', 'رضایت']]);
        $survey->method('getId')->willReturn('survey-1');
        $contact = $this->createMock(Entity::class);
        $contact->method('get')->willReturnMap([['name', 'سارا رضایی']]);
        $invite = $this->createMock(Entity::class);
        $invite->expects($this->exactly(5))->method('set')->willReturnCallback(static function (string $key, mixed $value) use (&$stored, $invite): Entity { $stored[$key] = $value; return $invite; });
        $invite->method('getId')->willReturn('invite-1');
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityRead')->willReturn(true);
        $acl->method('checkEntityCreate')->with($invite)->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->willReturnMap([['BidarSurvey', 'survey-1', $survey], ['Contact', 'contact-1', $contact]]);
        $manager->expects($this->once())->method('getNewEntity')->with('BidarSurveyInvitation')->willReturn($invite);
        $manager->expects($this->once())->method('saveEntity')->with($invite);
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['surveyId' => 'survey-1', 'contactId' => 'contact-1']);

        $response = (new PostSurveyInvitation($manager, $acl, $user))->process($request);
        $payload = json_decode((string) $response->getBody(), true);
        $this->assertSame(201, $response->getStatusCode());
        $this->assertSame('invite-1', $payload['id']);
        $this->assertSame('/app/survey/' . $payload['token'], $payload['url']);
        $this->assertSame(hash('sha256', $payload['token']), $stored['tokenHash']);
        $this->assertArrayNotHasKey('token', $stored);
    }

    public function testInvitationCannotBeCreatedForAContactOutsideTheUsersAcl(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $survey = $this->createMock(Entity::class);
        $questions = [['id' => 'q1', 'prompt' => 'رضایت؟', 'options' => [['id' => 'no', 'label' => 'خیر', 'score' => 0], ['id' => 'yes', 'label' => 'بله', 'score' => 1]]]];
        $survey->method('get')->willReturnMap([['status', 'Active'], ['questions', $questions]]);
        $contact = $this->createMock(Entity::class);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkEntityRead')->willReturnCallback(static fn (Entity $entity): bool => $entity === $survey);
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getEntityById')->willReturnMap([['BidarSurvey', 'survey-1', $survey], ['Contact', 'contact-1', $contact]]);
        $manager->expects($this->never())->method('getNewEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['surveyId' => 'survey-1', 'contactId' => 'contact-1']);

        $this->expectException(Forbidden::class);
        (new PostSurveyInvitation($manager, $acl, $user))->process($request);
    }
}
