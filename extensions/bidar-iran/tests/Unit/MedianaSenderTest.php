<?php

declare(strict_types=1);

namespace Espo\Modules\BidarIran\Tests\Unit;

use Espo\Core\Sms\Sender;
use Espo\Core\Sms\Sms;
use Espo\Modules\BidarIran\Sms\MedianaSender;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class MedianaSenderTest extends TestCase
{
    public function testMedianaSenderIsRegisteredAndUsesOfficialSendEndpoint(): void
    {
        $providers = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Resources/metadata/app/smsProviders.json'), true, 512, JSON_THROW_ON_ERROR);
        self::assertArrayHasKey('Mediana', $providers);

        $calls = [];
        $sender = new MedianaSender('secret-key', '9890009999', static function (string $url, array $options) use (&$calls): array {
            $calls[] = [$url, $options];
            return ['status' => 200, 'body' => ''];
        });
        self::assertInstanceOf(Sender::class, $sender);
        $sms = self::createMock(Sms::class);
        $sms->method('getToNumberList')->willReturn(['+989123456789']);
        $sms->method('getBody')->willReturn('سلام');

        $sender->send($sms);

        self::assertCount(1, $calls);
        self::assertSame('https://api.mediana.ir/sms/v1/send/sms', $calls[0][0]);
        self::assertSame('secret-key', $calls[0][1]['headers']['X-API-KEY']);
        self::assertSame(['09123456789'], $calls[0][1]['payload']['recipients']);
        self::assertSame('سلام', $calls[0][1]['payload']['messageText']);
        self::assertSame('9890009999', $calls[0][1]['payload']['sendingNumber']);
    }

    public function testMedianaSenderRejectsProviderFailuresWithoutLeakingKey(): void
    {
        $sender = new MedianaSender('private-key', null, static fn (): array => ['status' => 401, 'body' => 'unauthorized private-key']);
        try {
            $sender->sendDirect('09123456789', 'سلام');
            self::fail('Expected the provider failure to be surfaced.');
        } catch (RuntimeException $error) {
            self::assertStringNotContainsString('private-key', $error->getMessage());
            self::assertStringContainsString('Mediana', $error->getMessage());
        }
    }
}
