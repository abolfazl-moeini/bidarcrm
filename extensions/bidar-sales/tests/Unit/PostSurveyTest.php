<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Acl;
use Espo\Core\Api\Request;
use Espo\Core\Exceptions\BadRequest;
use Espo\Entities\User;
use Espo\Modules\BidarSales\Api\PostSurvey;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use PHPUnit\Framework\TestCase;

final class PostSurveyTest extends TestCase
{
    public function testCreatesAnAuthorizedSurveyOnlyAfterValidatingWeightedDefinitions(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->with('BidarSurvey', 'create')->willReturn(true);
        $entity = $this->createMock(Entity::class);
        $entity->expects($this->exactly(4))->method('set')->willReturnSelf();
        $entity->method('getId')->willReturn('survey-1');
        $acl->method('checkEntityCreate')->with($entity)->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects($this->once())->method('getNewEntity')->with('BidarSurvey')->willReturn($entity);
        $manager->expects($this->once())->method('saveEntity')->with($entity);
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) [
            'name' => 'رضایت مشتری', 'description' => 'خدمات', 'status' => 'Active',
            'questions' => [['id' => 'q1', 'prompt' => 'راضی بودید؟', 'required' => true, 'options' => [['id' => 'no', 'label' => 'خیر', 'score' => 0], ['id' => 'yes', 'label' => 'بله', 'score' => 4]]]],
        ]);

        $response = (new PostSurvey($manager, $acl, $user))->process($request);
        $this->assertSame(201, $response->getStatusCode());
        $this->assertSame('survey-1', json_decode((string) $response->getBody(), true)['id']);
    }

    public function testRejectsInvalidWeightedQuestionsBeforePersisting(): void
    {
        $user = $this->createMock(User::class);
        $user->method('isSystem')->willReturn(false);
        $acl = $this->createMock(Acl::class);
        $acl->method('checkScope')->willReturn(true);
        $manager = $this->createMock(EntityManager::class);
        $manager->expects($this->never())->method('getNewEntity');
        $request = $this->createMock(Request::class);
        $request->method('getParsedBody')->willReturn((object) ['name' => 'بدون پرسش', 'status' => 'Active', 'questions' => []]);

        $this->expectException(BadRequest::class);
        (new PostSurvey($manager, $acl, $user))->process($request);
    }
}
