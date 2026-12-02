<?php
/**
 * HTTP client for the Bidar CRM REST API.
 *
 * Owns all network access. Never touches options or HTML.
 *
 * @package BidarConnect
 */

defined('ABSPATH') || exit;

class Bidar_Connect_Client {
	const TIMEOUT_SECONDS = 15;
	const MAX_BODY_BYTES  = 1048576;

	/**
	 * @var string
	 */
	private $base_url;

	/**
	 * @var string
	 */
	private $api_key;

	/**
	 * @param string $base_url Normalized base URL, e.g. https://crm.example.com/api/v1
	 * @param string $api_key  Personal API key (sent only in the X-Api-Key header).
	 */
	public function __construct($base_url, $api_key) {
		$this->base_url = rtrim(trim((string) $base_url), '/');
		$this->api_key  = trim((string) $api_key);
	}

	/**
	 * Test the connection by reading the key owner's profile.
	 *
	 * @return array|WP_Error Array with id, name, user_name on success.
	 */
	public function test_connection() {
		$result = $this->request('GET', '/App/user', null);
		if (is_wp_error($result)) {
			return $result;
		}

		$user = null;
		if (isset($result['user']) && is_array($result['user'])) {
			$user = $result['user'];
		} elseif (isset($result['id'])) {
			$user = $result;
		}

		if (!is_array($user) || empty($user['id'])) {
			return new WP_Error('invalid_response', __('The CRM response could not be understood.', 'bidar-connect'));
		}

		$name = '';
		if (!empty($user['name'])) {
			$name = (string) $user['name'];
		} elseif (!empty($user['userName'])) {
			$name = (string) $user['userName'];
		}

		return array(
			'id'        => (string) $user['id'],
			'name'      => $name,
			'user_name' => isset($user['userName']) ? (string) $user['userName'] : '',
		);
	}

	/**
	 * Create a Lead in the CRM.
	 *
	 * @param array $lead Lead fields (firstName, lastName, phoneNumber, emailAddress, description, source, status, assignedUserId).
	 * @return array|WP_Error Array with at least id on success.
	 */
	public function create_lead(array $lead) {
		$result = $this->request('POST', '/Lead', $lead);
		if (is_wp_error($result)) {
			return $result;
		}

		$id = null;
		if (isset($result['id']) && is_string($result['id']) && '' !== $result['id']) {
			$id = $result['id'];
		} elseif (isset($result['user']) && is_array($result['user']) && !empty($result['user']['id'])) {
			$id = (string) $result['user']['id'];
		}

		if (null === $id) {
			return new WP_Error('invalid_response', __('The CRM response could not be understood.', 'bidar-connect'));
		}

		return array(
			'id'  => $id,
			'raw' => $result,
		);
	}

	/**
	 * Normalize a phone number: Persian/Arabic digits to Latin, strip
	 * separators, convert +98/0098/98 prefixes to 0, add leading 0 for
	 * 10-digit numbers starting with 9.
	 *
	 * @param string $phone Raw input.
	 * @return string Normalized digits, or empty string when invalid.
	 */
	public static function normalize_phone($phone) {
		$phone = (string) $phone;

		$persian = array('۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹');
		$arabic  = array('٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩');
		$latin   = array('0', '1', '2', '3', '4', '5', '6', '7', '8', '9');

		$phone = str_replace($persian, $latin, $phone);
		$phone = str_replace($arabic, $latin, $phone);
		$phone = preg_replace('/[^0-9+]/', '', trim($phone));

		if (strpos($phone, '+98') === 0) {
			$phone = '0' . substr($phone, 3);
		} elseif (strpos($phone, '0098') === 0) {
			$phone = '0' . substr($phone, 4);
		} elseif (strpos($phone, '98') === 0 && strlen($phone) > 11) {
			$phone = '0' . substr($phone, 2);
		} elseif (strlen($phone) === 10 && strpos($phone, '9') === 0) {
			$phone = '0' . $phone;
		}

		if (!preg_match('/^[0-9]{10,15}$/', $phone)) {
			return '';
		}

		return $phone;
	}

	/**
	 * Low-level request helper. The API key is only ever sent in the
	 * X-Api-Key header, never in the URL or body.
	 *
	 * @param string     $method HTTP method.
	 * @param string     $path   Path starting with /, e.g. /App/user.
	 * @param array|null $body   JSON body for POST/PUT/PATCH.
	 * @return array|WP_Error Decoded array on success.
	 */
	private function request($method, $path, $body) {
		if ('' === $this->base_url || '' === $this->api_key) {
			return new WP_Error('missing_config', __('Save the CRM address and API key first.', 'bidar-connect'));
		}

		$args = array(
			'method'     => strtoupper($method),
			'timeout'    => self::TIMEOUT_SECONDS,
			'sslverify'  => true,
			'redirection' => 0,
			'headers'    => array(
				'X-Api-Key'    => $this->api_key,
				'Accept'       => 'application/json',
				'Content-Type' => 'application/json',
				'User-Agent'   => 'BidarConnect/0.1.0',
			),
		);

		if (null !== $body) {
			$encoded = wp_json_encode($body);
			if (false === $encoded) {
				return new WP_Error('invalid_response', __('The CRM response could not be understood.', 'bidar-connect'));
			}
			$args['body'] = $encoded;
		}

		$response = wp_remote_request($this->base_url . $path, $args);

		if (is_wp_error($response)) {
			return new WP_Error('transport', __('Could not reach the CRM. Check the address, network and SSL certificate.', 'bidar-connect'));
		}

		$code = (int) wp_remote_retrieve_response_code($response);

		if (401 === $code) {
			return new WP_Error('http_401', __('The API key is invalid, revoked or expired.', 'bidar-connect'));
		}
		if (403 === $code) {
			return new WP_Error('http_403', __('The key is valid but lacks the required permission. Check the user role and Lead permission.', 'bidar-connect'));
		}
		if (404 === $code) {
			return new WP_Error('http_404', __('The API path was not found. The base URL must point to /api/v1.', 'bidar-connect'));
		}
		if (429 === $code) {
			return new WP_Error('http_429', __('Too many requests. Please try again in a moment.', 'bidar-connect'));
		}
		if ($code >= 500) {
			return new WP_Error('http_5xx', __('A temporary error occurred in the CRM. Please try again later.', 'bidar-connect'));
		}
		if ($code < 200 || $code >= 300) {
			return new WP_Error('http_' . $code, __('The CRM returned an unexpected response.', 'bidar-connect'));
		}

		$raw = wp_remote_retrieve_body($response);
		if (strlen($raw) > self::MAX_BODY_BYTES) {
			return new WP_Error('invalid_response', __('The CRM response could not be understood.', 'bidar-connect'));
		}

		$decoded = json_decode($raw, true);
		if (JSON_ERROR_NONE !== json_last_error() || !is_array($decoded)) {
			return new WP_Error('invalid_response', __('The CRM response could not be understood.', 'bidar-connect'));
		}

		return $decoded;
	}
}
