<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\SurveyScoring;
use PHPUnit\Framework\TestCase;

final class SurveyScoringTest extends TestCase
{
    public function testCalculatesWeightedPercentageAndAggregatesResponses(): void
    {
        $survey = [
            'questions' => [
                ['id' => 'q1', 'prompt' => 'اول', 'required' => true, 'options' => [['id' => 'low', 'label' => 'کم', 'score' => 0], ['id' => 'high', 'label' => 'زیاد', 'score' => 4]]],
                ['id' => 'q2', 'prompt' => 'دوم', 'required' => true, 'options' => [['id' => 'no', 'label' => 'خیر', 'score' => 1], ['id' => 'yes', 'label' => 'بله', 'score' => 3]]],
            ],
        ];
        $scoring = new SurveyScoring();

        $first = $scoring->score($survey, ['q1' => 'high', 'q2' => 'yes']);
        $second = $scoring->score($survey, ['q1' => 'low', 'q2' => 'no']);

        $this->assertSame(['score' => 7.0, 'maxScore' => 7.0, 'percentage' => 100.0], $first);
        $this->assertSame(['responses' => 2, 'averageScore' => 4.0, 'averagePercentage' => 57.14], $scoring->aggregate($survey, [$first, $second]));
    }

    public function testRejectsMissingRequiredAnswersAndUnknownOptions(): void
    {
        $survey = ['questions' => [['id' => 'q1', 'prompt' => 'رضایت؟', 'required' => true, 'options' => [['id' => 'yes', 'label' => 'بله', 'score' => 1], ['id' => 'no', 'label' => 'خیر', 'score' => 0]]]]];
        $scoring = new SurveyScoring();

        try {
            $scoring->score($survey, []);
            $this->fail('A required answer must be supplied.');
        } catch (\DomainException $exception) {
            $this->assertStringContainsString('q1', $exception->getMessage());
        }

        $this->expectException(\DomainException::class);
        $scoring->score($survey, ['q1' => 'unknown']);
    }

    public function testRejectsUnknownAnswerKeysAndInvalidWeights(): void
    {
        $survey = ['questions' => [['id' => 'q1', 'prompt' => 'رضایت؟', 'required' => false, 'options' => [['id' => 'yes', 'label' => 'بله', 'score' => 2], ['id' => 'no', 'label' => 'خیر', 'score' => 0]]]]];
        $scoring = new SurveyScoring();
        try {
            $scoring->score($survey, ['other' => 'yes']);
            $this->fail('Answer keys that do not belong to this survey must be rejected.');
        } catch (\DomainException $exception) {
            $this->assertStringContainsString('Unknown survey question', $exception->getMessage());
        }

        $this->expectException(\DomainException::class);
        $scoring->score(['questions' => [['id' => 'q1', 'prompt' => 'رضایت؟', 'options' => [['id' => 'bad', 'label' => 'بد', 'score' => -1], ['id' => 'good', 'label' => 'خوب', 'score' => 1]]]]], ['q1' => 'bad']);
    }

    public function testRejectsSurveyQuestionsWithoutPromptsAndDuplicateOptions(): void
    {
        $scoring = new SurveyScoring();
        $survey = ['questions' => [[
            'id' => 'q1', 'prompt' => '', 'required' => false,
            'options' => [['id' => 'same', 'label' => 'بله', 'score' => 1], ['id' => 'same', 'label' => 'خیر', 'score' => 0]],
        ]]];
        try {
            $scoring->score($survey, []);
            $this->fail('Question prompts are required.');
        } catch (\DomainException $exception) {
            $this->assertStringContainsString('must have a prompt', $exception->getMessage());
        }
        $survey['questions'][0]['prompt'] = 'پرسش معتبر';
        $this->expectException(\DomainException::class);
        $this->expectExceptionMessage('duplicate option ids');
        $scoring->score($survey, []);
    }
}
