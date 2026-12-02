<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Validates weighted survey answers and derives response and aggregate scores. */
final class SurveyScoring
{
    /** @param array<string, mixed> $survey @param array<string, string> $answers
     * @return array{score: float, maxScore: float, percentage: float}
     */
    public function score(array $survey, array $answers): array
    {
        $questions = $this->validateSurvey($survey);
        $questionIds = array_map(static fn (array $question): string => (string) $question['id'], $questions);
        $unknownQuestions = array_diff(array_map('strval', array_keys($answers)), $questionIds);
        if ($unknownQuestions !== []) throw new \DomainException('Unknown survey question in submitted answers.');
        $score = 0.0;
        $maxScore = 0.0;

        foreach ($questions as $question) {
            $questionId = (string) ($question['id'] ?? '');
            $options = $question['options'] ?? null;
            if ($questionId === '' || !is_array($options) || $options === []) {
                throw new \DomainException('Every survey question must have an id and at least one weighted option.');
            }
            $optionScores = [];
            $selectedScore = null;
            foreach ($options as $option) {
                if (!is_array($option) || !isset($option['id']) || !is_numeric($option['score'])) {
                    throw new \DomainException("Survey question {$questionId} contains an invalid option.");
                }
                $weight = (float) $option['score'];
                if (!is_finite($weight) || $weight < 0) {
                    throw new \DomainException("Survey question {$questionId} has an invalid score weight.");
                }
                $optionId = (string) $option['id'];
                if ($optionId === '') throw new \DomainException("Survey question {$questionId} contains an empty option id.");
                $optionScores[$optionId] = $weight;
            }
            $maxScore += max($optionScores);

            if (!array_key_exists($questionId, $answers) || $answers[$questionId] === '') {
                if (($question['required'] ?? true) === true) {
                    throw new \DomainException("A response is required for survey question {$questionId}.");
                }
                continue;
            }
            $selected = (string) $answers[$questionId];
            if (!array_key_exists($selected, $optionScores)) {
                throw new \DomainException("Unknown answer option for survey question {$questionId}.");
            }
            $selectedScore = $optionScores[$selected];
            $score += $selectedScore;
        }

        return [
            'score' => $score,
            'maxScore' => $maxScore,
            'percentage' => $maxScore > 0 ? round($score / $maxScore * 100, 2) : 0.0,
        ];
    }

    /** Validate a stored survey definition before inviting or accepting responses. @param array<string, mixed> $survey */
    public function validateSurvey(array $survey): array
    {
        $questions = $this->questions($survey);
        foreach ($questions as $question) {
            $questionId = (string) $question['id'];
            if (trim((string) ($question['prompt'] ?? '')) === '') throw new \DomainException("Survey question {$questionId} must have a prompt.");
            $options = $question['options'] ?? null;
            if (!is_array($options) || count($options) < 2) throw new \DomainException("Survey question {$questionId} needs at least two options.");
            $seen = [];
            foreach ($options as $option) {
                if (!is_array($option) || !isset($option['id']) || trim((string) ($option['id'] ?? '')) === '' || trim((string) ($option['label'] ?? '')) === '' || !is_numeric($option['score'] ?? null)) {
                    throw new \DomainException("Survey question {$questionId} contains an invalid option.");
                }
                $optionId = (string) $option['id'];
                if (isset($seen[$optionId])) throw new \DomainException("Survey question {$questionId} has duplicate option ids.");
                $seen[$optionId] = true;
                $weight = (float) $option['score'];
                if (!is_finite($weight) || $weight < 0) throw new \DomainException("Survey question {$questionId} has an invalid score weight.");
            }
        }
        return $questions;
    }

    /** @param array<string, mixed> $survey @param list<array{score: float, maxScore: float, percentage: float}> $responses
     * @return array{responses: int, averageScore: float, averagePercentage: float}
     */
    public function aggregate(array $survey, array $responses): array
    {
        $this->validateSurvey($survey);
        if ($responses === []) return ['responses' => 0, 'averageScore' => 0.0, 'averagePercentage' => 0.0];
        $scoreTotal = 0.0;
        $percentageTotal = 0.0;
        foreach ($responses as $response) {
            if (!isset($response['score'], $response['maxScore'], $response['percentage']) || !is_numeric($response['score']) || !is_numeric($response['maxScore']) || !is_numeric($response['percentage'])) {
                throw new \DomainException('Survey response score data is invalid.');
            }
            $scoreTotal += (float) $response['score'];
            $percentageTotal += (float) $response['percentage'];
        }
        $count = count($responses);
        return [
            'responses' => $count,
            'averageScore' => round($scoreTotal / $count, 2),
            'averagePercentage' => round($percentageTotal / $count, 2),
        ];
    }

    /** @param array<string, mixed> $survey @return list<array<string, mixed>> */
    private function questions(array $survey): array
    {
        $questions = $survey['questions'] ?? null;
        if (!is_array($questions) || $questions === []) throw new \DomainException('Survey must contain at least one question.');
        $ids = [];
        foreach ($questions as $index => $question) {
            if (is_object($question)) $question = get_object_vars($question);
            if (!is_array($question)) throw new \DomainException('Survey question data is invalid.');
            $id = (string) ($question['id'] ?? '');
            if ($id === '' || isset($ids[$id])) throw new \DomainException('Survey question ids must be unique and non-empty.');
            $ids[$id] = true;
            if (isset($question['options']) && is_array($question['options'])) {
                $question['options'] = array_map(static fn (mixed $option): mixed => is_object($option) ? get_object_vars($option) : $option, $question['options']);
            }
            $questions[$index] = $question;
        }
        return array_values($questions);
    }
}
