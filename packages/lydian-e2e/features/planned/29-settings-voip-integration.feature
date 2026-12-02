@planned @wave-2 @voip @security
Feature: VoIP / Caller-ID Integration Settings Tab in Headless Panel

  @scenario-56
  Scenario: Admin enables VoIP integration in Settings, masks webhook secret, copies calllog URL, and triggers test popup
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin opens "تنظیمات ویپ (VoIP)" tab and enables Caller-ID integration
    And admin sets webhook secret and clicks "ذخیره تنظیمات ویپ"
    And admin copies webhook URL ("/api/calllog/insert?apikey=...") and clicks "ارسال تماس آزمایشی"
    And admin clicks the header Caller-ID icon and enables "همه تماس‌ها را نمایش بده"
    Then admin sees incoming VoIP popup toast with quick "افزودن شخص" / "افزودن معامله" actions
    And after reload the saved webhook secret is masked (write-only) with clean console and network
