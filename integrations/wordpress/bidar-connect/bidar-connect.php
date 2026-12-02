<?php
/**
 * Plugin Name: Bidar Connect
 * Description: Connect a WordPress site to Bidar CRM with a personal API key.
 * Version: 0.1.0
 * Requires at least: 6.2
 * Requires PHP: 8.1
 * Author: Bidar CRM
 * License: GPL-2.0-or-later
 * Text Domain: bidar-connect
 * Domain Path: /languages
 *
 * @package BidarConnect
 */

defined('ABSPATH') || exit;

define('BIDAR_CONNECT_VERSION', '0.1.0');
define('BIDAR_CONNECT_OPTION', 'bidar_connect_settings');
define('BIDAR_CONNECT_PLUGIN_FILE', __FILE__);
define('BIDAR_CONNECT_PLUGIN_DIR', plugin_dir_path(__FILE__));

require_once BIDAR_CONNECT_PLUGIN_DIR . 'includes/class-client.php';
require_once BIDAR_CONNECT_PLUGIN_DIR . 'includes/class-settings.php';
require_once BIDAR_CONNECT_PLUGIN_DIR . 'includes/class-admin.php';

/**
 * Default settings. Stored with autoload=false.
 *
 * @return array{base_url: string, api_key: string, crm_user_id: string, crm_user_name: string, last_test_lead: array{id: string, created_at: string}|array{}}
 */
function bidar_connect_get_default_settings() {
	return array(
		'base_url'       => '',
		'api_key'        => '',
		'crm_user_id'    => '',
		'crm_user_name'  => '',
		'last_test_lead' => array(),
	);
}

/**
 * Retrieve stored settings merged with defaults.
 *
 * @return array
 */
function bidar_connect_get_settings() {
	$stored = get_option(BIDAR_CONNECT_OPTION, array());
	if (!is_array($stored)) {
		$stored = array();
	}
	return array_merge(bidar_connect_get_default_settings(), $stored);
}

/**
 * Whether the plugin has the minimum configuration to talk to the CRM.
 *
 * @param array|null $settings Optional settings array.
 * @return bool
 */
function bidar_connect_is_configured($settings = null) {
	if (null === $settings) {
		$settings = bidar_connect_get_settings();
	}
	return '' !== trim((string) ($settings['base_url'] ?? '')) && '' !== trim((string) ($settings['api_key'] ?? ''));
}

/**
 * Per-user transient key for admin notices.
 *
 * @param string $suffix Notice bucket.
 * @return string
 */
function bidar_connect_notice_key($suffix = 'result') {
	return 'bidar_connect_' . $suffix . '_' . get_current_user_id();
}

function bidar_connect_activate() {
	$existing = get_option(BIDAR_CONNECT_OPTION, null);
	if (null === $existing) {
		add_option(BIDAR_CONNECT_OPTION, bidar_connect_get_default_settings(), '', false);
	}
}
register_activation_hook(__FILE__, 'bidar_connect_activate');

function bidar_connect_deactivate() {
	delete_transient(bidar_connect_notice_key('result'));
}
register_deactivation_hook(__FILE__, 'bidar_connect_deactivate');

function bidar_connect_load_textdomain() {
	load_plugin_textdomain('bidar-connect', false, dirname(plugin_basename(__FILE__)) . '/languages');
}
add_action('plugins_loaded', 'bidar_connect_load_textdomain');

function bidar_connect_admin_init() {
	if (is_admin() && current_user_can('manage_options')) {
		$admin = new Bidar_Connect_Admin();
		$admin->register();
	}
}
add_action('init', 'bidar_connect_admin_init');
