<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\NotFound;
use Espo\ORM\EntityManager;

final class GetPublicWebform implements Action
{
    public function __construct(private ?EntityManager $entityManager = null) {}

    public function process(Request $request): Response
    {
        $form = $this->findActive((string) $request->getRouteParam('token'));
        $fields = $this->normalize($form->get('fieldDefinitions'));
        $required = array_values(array_intersect($this->normalize($form->get('requiredFields')), array_keys($fields)));
        return ResponseComposer::json([
            'name' => $form->get('name'), 'introText' => $form->get('introText'), 'fields' => array_values($fields),
            'requiredFields' => $required, 'thankYouMessage' => $form->get('thankYouMessage'), 'redirectUrl' => $form->get('redirectUrl'),
        ]);
    }

    /** @return \Espo\ORM\Entity */
    public function findActive(string $token): \Espo\ORM\Entity
    {
        if (!$this->entityManager || strlen($token) !== 64 || !ctype_xdigit($token)) throw new NotFound('Web form was not found.');
        $form = $this->entityManager->getRDBRepository('BidarWebform')->where(['publicToken' => $token, 'status' => 'Active'])->findOne();
        if (!$form) throw new NotFound('Web form was not found.');
        return $form;
    }

    /** @return array<string, array<string, mixed>> */
    private function normalize(mixed $values): array
    {
        $result = [];
        foreach ((array) $values as $value) {
            if (is_object($value)) $value = get_object_vars($value);
            if (!is_array($value)) continue;
            $key = trim((string) ($value['key'] ?? ''));
            if (in_array($key, ['name', 'phoneNumber', 'emailAddress', 'accountName', 'description'], true)) $result[$key] = ['key' => $key, 'label' => mb_substr(trim((string) ($value['label'] ?? $key)), 0, 100), 'type' => 'text'];
        }
        return $result;
    }
}
