<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Core\Api\Request;
use Espo\Core\Exceptions\NotFound;
use Espo\Modules\BidarSales\Api\PostSurveyResponse;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use Espo\ORM\Repository\RDBSelectBuilder;
use Espo\ORM\TransactionManager;
use PHPUnit\Framework\TestCase;

final class PostSurveyResponseTest extends TestCase
{
    public function testPublicResponseIsScoredAndBoundToTheContactOnItsSingleUseInvitation(): void
    {
        $token = str_repeat('a', 64);
        $invitation = $this->createMock(Entity::class);
        $invitation->method('get')->willReturnMap([['expiresAt', null], ['surveyId', 'survey-1'], ['contactId', 'contact-1']]);
        $invitation->method('getId')->willReturn('invite-1');
        $invitation->expects($this->once())->method('set')->with('usedAt', $this->isType('string'))->willReturnSelf();
        $survey = $this->createMock(Entity::class);
        $survey->method('get')->willReturnMap([
            ['status', 'Active'],
            ['questions', [['id' => 'q1', 'prompt' => 'رضایت؟', 'required' => true, 'options' => [['id' => 'low', 'label' => 'کم', 'score' => 0], ['id' => 'high', 'label' => 'زیاد', 'score' => 4]]]]],
            ['name', 'رضایت'],
        ]);
        $survey->method('getId')->willReturn('survey-1');
        $responseEntity = $this->createMock(Entity::class);
        $values = [];
        $responseEntity->expects($this->exactly(9))->method('set')->willReturnCallback(static function (string $field, mixed $value) use (&$values, $responseEntity): Entity { $values[$field] = $value; return $responseEntity; });
        $responseEntity->method('getId')->willReturn('response-1');

        $query = $this->createMock(RDBSelectBuilder::class);
        $query->method('findOne')->willReturn($invitation);
        $repository = $this->createMock(RDBRepository::class);
        $repository->expects($this->once())->method('where')->with(['tokenHash' => hash('sha256', $token), 'usedAt' => null])->willReturn($query);
        $transactions = $this->createMock(TransactionManager::class);
        $transactions->expects($this->once())->method('run')->willReturnCallback(static fn (callable $callback) => $callback());
        $manager = $this->createMock(EntityManager::class);
        $manager->method('getRDBRepository')->with('BidarSurveyInvitation')->willReturn($repository);
        $manager->method('getEntityById')->with('BidarSurvey', 'survey-1')->willReturn($survey);
        $manager->method('getNewEntity')->with('BidarSurveyResponse')->willReturn($responseEntity);
        $manager->expects($this->exactly(2))->method('saveEntity');
        $manager->method('getTransactionManager')->willReturn($transactions);
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->with('token')->willReturn($token);
        $request->method('getParsedBody')->willReturn((object) ['answers' => (object) ['q1' => 'high']]);

        $result = (new PostSurveyResponse($manager))->process($request);
        $payload = json_decode((string) $result->getBody(), true);
        $this->assertSame(201, $result->getStatusCode());
        $this->assertSame('contact-1', $values['contactId']);
        $this->assertSame('survey-1', $values['surveyId']);
        $this->assertSame(['q1' => 'high'], $values['answers']);
        $this->assertSame(100.0, (float) $payload['percentage']);
    }

    public function testMalformedInvitationTokensAreRejectedBeforeDatabaseLookup(): void
    {
        $manager = $this->createMock(EntityManager::class);
        $manager->expects($this->never())->method('getRDBRepository');
        $request = $this->createMock(Request::class);
        $request->method('getRouteParam')->with('token')->willReturn('short');
        $this->expectException(NotFound::class);
        (new PostSurveyResponse($manager))->process($request);
    }
}
