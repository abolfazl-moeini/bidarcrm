<?php
/**
 * WordPress admin UI: settings page and admin_post handlers.
 *
 * Owns HTML rendering and request routing. Raw HTTP lives in
 * Bidar_Connect_Client; option rules live in Bidar_Connect_Settings.
 *
 * @package BidarConnect
 */

defined('ABSPATH') || exit;

class Bidar_Connect_Admin {
	const MENU_SLUG = 'bidar-connect';

	public function register() {
		add_action('admin_menu', array($this, 'add_menu'));
		add_action('admin_post_bidar_connect_save', array($this, 'handle_save'));
		add_action('admin_post_bidar_connect_test', array($this, 'handle_test'));
		add_action('admin_post_bidar_connect_send_lead', array($this, 'handle_send_lead'));
		add_action('admin_post_bidar_connect_clear_test', array($this, 'handle_clear_test'));
		add_action('admin_post_bidar_connect_delete_key', array($this, 'handle_delete_key'));
	}

	public function add_menu() {
		add_options_page(
			__('Bidar Connect', 'bidar-connect'),
			__('Bidar Connect', 'bidar-connect'),
			'manage_options',
			self::MENU_SLUG,
			array($this, 'render_page')
		);
	}

	// ------------------------------------------------------------------
	// Handlers
	// ------------------------------------------------------------------

	public function handle_save() {
		$this->guard('bidar_connect_save');

		$settings = bidar_connect_get_settings();

		$raw_base   = isset($_POST['base_url']) ? wp_unslash($_POST['base_url']) : '';
		$raw_key    = isset($_POST['api_key']) ? wp_unslash($_POST['api_key']) : '';
		$replace    = !empty($_POST['replace_key']);
		$normalized = Bidar_Connect_Settings::normalize_base_url(sanitize_text_field($raw_base));

		if (is_wp_error($normalized)) {
			$this->store_notice('error', $normalized->get_error_message());
			$this->redirect();
		}

		$built = Bidar_Connect_Settings::build_settings($settings, $normalized, sanitize_text_field($raw_key), $replace);
		if (is_wp_error($built)) {
			$this->store_notice('error', $built->get_error_message());
			$this->redirect();
		}

		update_option(BIDAR_CONNECT_OPTION, $built, false);
		$this->store_notice('success', __('Settings saved. Test the connection before sending a lead.', 'bidar-connect'));
		$this->redirect();
	}

	public function handle_test() {
		$this->guard('bidar_connect_test');

		$settings = bidar_connect_get_settings();
		if (!bidar_connect_is_configured($settings)) {
			$this->store_notice('error', __('Save the CRM address and API key first.', 'bidar-connect'));
			$this->redirect();
		}

		$client = new Bidar_Connect_Client($settings['base_url'], $settings['api_key']);
		$result = $client->test_connection();

		if (is_wp_error($result)) {
			$this->store_notice('error', $this->message_for($result));
			$this->redirect();
		}

		$settings['crm_user_id']   = $result['id'];
		$settings['crm_user_name'] = $result['name'];
		update_option(BIDAR_CONNECT_OPTION, $settings, false);

		/* translators: %s is the CRM user name. */
		$this->store_notice('success', sprintf(__('Connected as %s.', 'bidar-connect'), $result['name']));
		$this->redirect();
	}

	public function handle_send_lead() {
		$this->guard('bidar_connect_send_lead');

		$settings = bidar_connect_get_settings();
		if (!bidar_connect_is_configured($settings)) {
			$this->store_notice('error', __('Save the CRM address and API key first.', 'bidar-connect'));
			$this->redirect();
		}

		if (!empty($settings['last_test_lead']['id'])) {
			$this->store_notice('error', __('A test lead was already sent. Clear the previous result to send a new one.', 'bidar-connect'));
			$this->redirect();
		}

		$first = isset($_POST['first_name']) ? sanitize_text_field(wp_unslash($_POST['first_name'])) : '';
		$last  = isset($_POST['last_name']) ? sanitize_text_field(wp_unslash($_POST['last_name'])) : '';
		$phone = isset($_POST['phone']) ? sanitize_text_field(wp_unslash($_POST['phone'])) : '';
		$email = isset($_POST['email']) ? sanitize_email(wp_unslash($_POST['email'])) : '';
		$desc  = isset($_POST['description']) ? sanitize_textarea_field(wp_unslash($_POST['description'])) : '';

		if ('' === $first || '' === $last) {
			$this->store_notice('error', __('First name and last name are required.', 'bidar-connect'));
			$this->redirect();
		}
		if (mb_strlen($first) > 100 || mb_strlen($last) > 100) {
			$this->store_notice('error', __('First name and last name must be at most 100 characters.', 'bidar-connect'));
			$this->redirect();
		}
		if (mb_strlen($desc) > 2000) {
			$this->store_notice('error', __('Description must be at most 2000 characters.', 'bidar-connect'));
			$this->redirect();
		}

		$normalized_phone = Bidar_Connect_Client::normalize_phone($phone);
		if ('' === $normalized_phone) {
			$this->store_notice('error', __('The phone number is not valid.', 'bidar-connect'));
			$this->redirect();
		}

		if ('' !== $email && !is_email($email)) {
			$this->store_notice('error', __('The email address is not valid.', 'bidar-connect'));
			$this->redirect();
		}

		$client = new Bidar_Connect_Client($settings['base_url'], $settings['api_key']);

		$assigned = (string) ($settings['crm_user_id'] ?? '');
		if ('' === $assigned) {
			$profile = $client->test_connection();
			if (is_wp_error($profile)) {
				$this->store_notice('error', $this->message_for($profile));
				$this->redirect();
			}
			$assigned                    = $profile['id'];
			$settings['crm_user_id']     = $profile['id'];
			$settings['crm_user_name']   = $profile['name'];
			update_option(BIDAR_CONNECT_OPTION, $settings, false);
		}

		$lead = array(
			'firstName'      => $first,
			'lastName'       => $last,
			'phoneNumber'    => $normalized_phone,
			'source'         => 'Web Site',
			'status'         => 'New',
			'assignedUserId' => $assigned,
		);
		if ('' !== $email) {
			$lead['emailAddress'] = $email;
		}
		if ('' !== $desc) {
			$lead['description'] = $desc;
		}

		$created = $client->create_lead($lead);
		if (is_wp_error($created)) {
			$this->store_notice('error', $this->message_for($created));
			$this->redirect();
		}

		$settings['last_test_lead'] = array(
			'id'         => $created['id'],
			'created_at' => current_time('mysql'),
		);
		update_option(BIDAR_CONNECT_OPTION, $settings, false);

		/* translators: %s is the CRM lead ID. */
		$this->store_notice('success', sprintf(__('Test lead created with ID %s.', 'bidar-connect'), $created['id']), $created['id']);
		$this->redirect();
	}

	public function handle_clear_test() {
		$this->guard('bidar_connect_clear_test');

		$settings = bidar_connect_get_settings();
		$settings['last_test_lead'] = array();
		update_option(BIDAR_CONNECT_OPTION, $settings, false);

		$this->store_notice('success', __('Previous test result cleared. You can send a new test lead.', 'bidar-connect'));
		$this->redirect();
	}

	public function handle_delete_key() {
		$this->guard('bidar_connect_delete_key');

		$settings = bidar_connect_get_settings();
		$settings['api_key']        = '';
		$settings['crm_user_id']    = '';
		$settings['crm_user_name']  = '';
		$settings['last_test_lead'] = array();
		update_option(BIDAR_CONNECT_OPTION, $settings, false);

		$this->store_notice('success', __('The API key was removed from WordPress. Revoke it in the CRM panel if it is no longer needed.', 'bidar-connect'));
		$this->redirect();
	}

	// ------------------------------------------------------------------
	// Page
	// ------------------------------------------------------------------

	public function render_page() {
		if (!current_user_can('manage_options')) {
			wp_die(esc_html__('You are not allowed to access this page.', 'bidar-connect'), 403);
		}

		$settings = bidar_connect_get_settings();
		$notice   = get_transient(bidar_connect_notice_key());
		if (false !== $notice) {
			delete_transient(bidar_connect_notice_key());
		}

		$masked       = Bidar_Connect_Settings::mask_key($settings['api_key']);
		$has_key      = '' !== (string) ($settings['api_key'] ?? '');
		$connected_as = (string) ($settings['crm_user_name'] ?? '');
		$last_lead    = is_array($settings['last_test_lead'] ?? null) ? $settings['last_test_lead'] : array();
		$has_lead     = !empty($last_lead['id']);
		?>
		<div class="wrap">
			<h1><?php esc_html_e('Bidar Connect', 'bidar-connect'); ?></h1>

			<?php if (is_array($notice) && !empty($notice['message'])) : ?>
				<div class="<?php echo 'success' === ($notice['type'] ?? '') ? 'notice notice-success' : 'notice notice-error'; ?>" role="<?php echo 'success' === ($notice['type'] ?? '') ? 'status' : 'alert'; ?>">
					<p><?php echo esc_html($notice['message']); ?></p>
					<?php if (!empty($notice['lead_id'])) : ?>
						<p><code dir="ltr"><?php echo esc_html($notice['lead_id']); ?></code></p>
					<?php endif; ?>
				</div>
			<?php endif; ?>

			<?php if ('' !== $connected_as) : ?>
				<div class="notice notice-info" role="status">
					<p><?php printf(esc_html__('Connected as %s.', 'bidar-connect'), esc_html($connected_as)); ?></p>
				</div>
			<?php endif; ?>

			<h2><?php esc_html_e('Connection', 'bidar-connect'); ?></h2>
			<form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
				<input type="hidden" name="action" value="bidar_connect_save" />
				<?php wp_nonce_field('bidar_connect_save'); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="bidar-connect-base-url"><?php esc_html_e('CRM base URL', 'bidar-connect'); ?></label></th>
						<td>
							<input type="url" id="bidar-connect-base-url" name="base_url" dir="ltr" class="regular-text code" required value="<?php echo esc_attr($settings['base_url']); ?>" placeholder="https://crm.example.com/api/v1" />
							<p class="description"><?php esc_html_e('Must start with https and point to /api/v1.', 'bidar-connect'); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="bidar-connect-api-key"><?php esc_html_e('API key', 'bidar-connect'); ?></label></th>
						<td>
							<?php if ($has_key) : ?>
								<p><code dir="ltr"><?php echo esc_html($masked); ?></code></p>
								<p>
									<label for="bidar-connect-replace-key">
										<input type="checkbox" id="bidar-connect-replace-key" name="replace_key" value="1" />
										<?php esc_html_e('Replace the key', 'bidar-connect'); ?>
									</label>
								</p>
							<?php endif; ?>
							<input type="password" id="bidar-connect-api-key" name="api_key" dir="ltr" class="regular-text code" autocomplete="new-password" value="" placeholder="<?php echo $has_key ? esc_attr__('Enter a new key to replace', 'bidar-connect') : esc_attr__('Paste the key from the CRM panel', 'bidar-connect'); ?>" />
							<p class="description"><?php esc_html_e('Create the key in the CRM panel under Settings, API keys. The full key is shown only once there.', 'bidar-connect'); ?></p>
						</td>
					</tr>
				</table>
				<?php submit_button(__('Save settings', 'bidar-connect')); ?>
			</form>

			<hr />

			<h2><?php esc_html_e('Test connection', 'bidar-connect'); ?></h2>
			<form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
				<input type="hidden" name="action" value="bidar_connect_test" />
				<?php wp_nonce_field('bidar_connect_test'); ?>
				<?php submit_button(__('Test connection', 'bidar-connect'), 'secondary'); ?>
			</form>

			<hr />

			<h2><?php esc_html_e('Send a test lead', 'bidar-connect'); ?></h2>
			<?php if ($has_lead) : ?>
				<div class="notice notice-info inline" role="status">
					<p>
						<?php esc_html_e('A test lead was already sent with ID:', 'bidar-connect'); ?>
						<code dir="ltr"><?php echo esc_html($last_lead['id']); ?></code>
					</p>
				</div>
				<form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
					<input type="hidden" name="action" value="bidar_connect_clear_test" />
					<?php wp_nonce_field('bidar_connect_clear_test'); ?>
					<?php submit_button(__('Clear test result', 'bidar-connect'), 'secondary'); ?>
				</form>
			<?php else : ?>
				<form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
					<input type="hidden" name="action" value="bidar_connect_send_lead" />
					<?php wp_nonce_field('bidar_connect_send_lead'); ?>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="bidar-connect-first-name"><?php esc_html_e('First name', 'bidar-connect'); ?></label></th>
							<td><input type="text" id="bidar-connect-first-name" name="first_name" class="regular-text" required maxlength="100" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="bidar-connect-last-name"><?php esc_html_e('Last name', 'bidar-connect'); ?></label></th>
							<td><input type="text" id="bidar-connect-last-name" name="last_name" class="regular-text" required maxlength="100" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="bidar-connect-phone"><?php esc_html_e('Phone number', 'bidar-connect'); ?></label></th>
							<td>
								<input type="tel" id="bidar-connect-phone" name="phone" dir="ltr" class="regular-text" required />
								<p class="description"><?php esc_html_e('Persian digits are converted automatically.', 'bidar-connect'); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="bidar-connect-email"><?php esc_html_e('Email (optional)', 'bidar-connect'); ?></label></th>
							<td><input type="email" id="bidar-connect-email" name="email" dir="ltr" class="regular-text" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="bidar-connect-description"><?php esc_html_e('Description (optional)', 'bidar-connect'); ?></label></th>
							<td><textarea id="bidar-connect-description" name="description" class="large-text" rows="3" maxlength="2000"></textarea></td>
						</tr>
					</table>
					<?php submit_button(__('Send test lead', 'bidar-connect'), 'secondary'); ?>
				</form>
			<?php endif; ?>

			<hr />

			<h2><?php esc_html_e('Danger zone', 'bidar-connect'); ?></h2>
			<form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
				<input type="hidden" name="action" value="bidar_connect_delete_key" />
				<?php wp_nonce_field('bidar_connect_delete_key'); ?>
				<?php submit_button(__('Delete stored key', 'bidar-connect'), 'delete'); ?>
			</form>
		</div>
		<?php
	}

	// ------------------------------------------------------------------
	// Helpers
	// ------------------------------------------------------------------

	/**
	 * Capability + nonce guard for every admin_post handler.
	 *
	 * @param string $action Nonce action name.
	 */
	private function guard($action) {
		if (!current_user_can('manage_options')) {
			wp_die(esc_html__('You are not allowed to access this page.', 'bidar-connect'), 403);
		}
		check_admin_referer($action);
	}

	/**
	 * Store a one-time notice for the current user.
	 *
	 * @param string $type    success|error.
	 * @param string $message Already translated message.
	 * @param string $lead_id Optional lead ID.
	 */
	private function store_notice($type, $message, $lead_id = '') {
		set_transient(
			bidar_connect_notice_key(),
			array(
				'type'    => $type,
				'message' => $message,
				'lead_id' => $lead_id,
			),
			5 * MINUTE_IN_SECONDS
		);
	}

	/**
	 * Redirect back to the settings page and stop.
	 */
	private function redirect() {
		wp_safe_redirect(admin_url('options-general.php?page=' . self::MENU_SLUG));
		exit;
	}

	/**
	 * Map a client WP_Error to a user-facing Persian/English message.
	 * Raw server payloads are never shown; details go to the debug log only.
	 *
	 * @param WP_Error $error Error from the client.
	 * @return string
	 */
	private function message_for(WP_Error $error) {
		$code = $error->get_error_code();

		if (defined('WP_DEBUG') && WP_DEBUG) {
			error_log('[bidar-connect] CRM request failed: ' . $code); // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log
		}

		$map = array(
			'missing_config'   => __('Save the CRM address and API key first.', 'bidar-connect'),
			'transport'        => __('Could not reach the CRM. Check the address, network and SSL certificate.', 'bidar-connect'),
			'http_401'         => __('The API key is invalid, revoked or expired.', 'bidar-connect'),
			'http_403'         => __('The key is valid but lacks the required permission. Check the user role and Lead permission.', 'bidar-connect'),
			'http_404'         => __('The API path was not found. The base URL must point to /api/v1.', 'bidar-connect'),
			'http_429'         => __('Too many requests. Please try again in a moment.', 'bidar-connect'),
			'http_5xx'         => __('A temporary error occurred in the CRM. Please try again later.', 'bidar-connect'),
			'invalid_response' => __('The CRM response could not be understood.', 'bidar-connect'),
		);

		if (isset($map[$code])) {
			return $map[$code];
		}

		return __('The CRM returned an unexpected response.', 'bidar-connect');
	}
}
