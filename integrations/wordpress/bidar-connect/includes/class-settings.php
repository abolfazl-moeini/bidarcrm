<?php
/**
 * Settings storage, sanitization and helpers.
 *
 * Owns the option. Never performs network requests or renders HTML.
 *
 * @package BidarConnect
 */

defined('ABSPATH') || exit;

class Bidar_Connect_Settings {
	/**
	 * Normalize and validate a CRM base URL.
	 *
	 * Only https is accepted, except http for localhost, 127.0.0.1
	 * and .test domains when WP_DEBUG is on.
	 *
	 * @param string $url Raw input.
	 * @return string|WP_Error Normalized URL without trailing slash.
	 */
	public static function normalize_base_url($url) {
		$url = trim((string) $url);
		if ('' === $url) {
			return new WP_Error('missing_config', __('Save the CRM address and API key first.', 'bidar-connect'));
		}

		if (!preg_match('#^https?://#i', $url)) {
			$url = 'https://' . $url;
		}

		$parts = wp_parse_url($url);
		if (false === $parts || empty($parts['host'])) {
			return new WP_Error('missing_config', __('Save the CRM address and API key first.', 'bidar-connect'));
		}

		$scheme = strtolower($parts['scheme'] ?? '');
		$host   = strtolower($parts['host'] ?? '');

		if (!empty($parts['user']) || !empty($parts['pass'])) {
			return new WP_Error('missing_config', __('Save the CRM address and API key first.', 'bidar-connect'));
		}
		if (!empty($parts['query']) || !empty($parts['fragment'])) {
			return new WP_Error('missing_config', __('Save the CRM address and API key first.', 'bidar-connect'));
		}

		$is_local = (
			'localhost' === $host
			|| '127.0.0.1' === $host
			|| substr($host, -5) === '.test'
		);

		if ('https' === $scheme) {
			// Always allowed.
		} elseif ('http' === $scheme && $is_local && defined('WP_DEBUG') && WP_DEBUG) {
			// Local development exception only.
		} else {
			return new WP_Error('missing_config', __('The CRM address must use https.', 'bidar-connect'));
		}

		$normalized = $scheme . '://' . $host;
		if (!empty($parts['port'])) {
			$normalized .= ':' . (int) $parts['port'];
		}
		if (!empty($parts['path'])) {
			$normalized .= rtrim($parts['path'], '/');
		}

		$checked = esc_url_raw($normalized);
		if ('' === $checked) {
			return new WP_Error('missing_config', __('Save the CRM address and API key first.', 'bidar-connect'));
		}

		return $normalized;
	}

	/**
	 * Mask a key for display: bullets plus the last 4 characters.
	 *
	 * @param string $key Stored key.
	 * @return string
	 */
	public static function mask_key($key) {
		$key = (string) $key;
		if ('' === $key) {
			return '';
		}
		$tail = substr($key, -4);
		/* translators: %s is the last 4 characters of the API key. */
		return sprintf(__('••••%s', 'bidar-connect'), $tail);
	}

	/**
	 * Build the settings array from validated inputs.
	 *
	 * @param array $current Current stored settings.
	 * @param string $base_url Normalized base URL.
	 * @param string $api_key  Raw API key (may be empty to keep the current key).
	 * @param bool  $replace_key Whether the key should be replaced.
	 * @return array|WP_Error
	 */
	public static function build_settings(array $current, $base_url, $api_key, $replace_key) {
		$api_key = preg_replace('/\s+/', '', (string) $api_key);

		if ($replace_key) {
			if ('' === $api_key) {
				return new WP_Error('missing_config', __('Enter the new API key or uncheck the replace option.', 'bidar-connect'));
			}
			$current['api_key']       = $api_key;
			$current['crm_user_id']   = '';
			$current['crm_user_name'] = '';
			$current['last_test_lead'] = array();
		} elseif ('' !== $api_key) {
			// A key was typed without checking replace: do not silently apply it.
			return new WP_Error('missing_config', __('Check the replace option to apply a new API key.', 'bidar-connect'));
		}

		$old_base = (string) ($current['base_url'] ?? '');
		$current['base_url'] = $base_url;
		if ($old_base !== $base_url) {
			$current['crm_user_id']    = '';
			$current['crm_user_name']  = '';
			$current['last_test_lead'] = array();
		}

		return $current;
	}
}
