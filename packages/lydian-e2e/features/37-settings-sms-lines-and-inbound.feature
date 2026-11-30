@planned @wave-3 @settings @sms @security
Feature: Complete SMS Suite (Multi-Provider Lines, Canned Responses, Scheduled/Birthday SMS, Inbound Rules, Bulk Approval)

  @scenario-39 @security
  Scenario: Admin adds a provider SMS line, masks API key, sets default line, copies GET inbound webhook, and tests send
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "پیامک‌ها" ← "شماره‌های پیامک"
    And admin clicks "افزودن شماره", selects provider "مدیانا", enters API Key and line number, saves, and selects it as "پیش فرض"
    And admin clicks the gear icon to open "تنظیمات و تست ارسال پیامک", verifies the GET inbound webhook URL, and clicks "تست ارسال پیامک"
    Then the line persists in the table, test send responds cleanly, and the saved API key is masked (write-only) after reload with clean console and network

  @sms-canned-responses-and-scheduled @scenario-49 @scenario-63
  Scenario: Sales rep creates canned response with [#] variables, sends scheduled SMS, and links birthday template
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens "تنظیمات" ← "پیامک‌ها" ← "پاسخ‌های آماده", creates template "خوش آمدگویی" with "[#]" contact variables, and saves
    And admin opens a contact profile, clicks the SMS icon, inserts "خوش آمدگویی", picks a future date/time via the clock icon, and sends
    And admin edits the contact's birth date and assigns a "تبریک تولد" template
    Then the SMS thread shows resolved contact name, sender line, and scheduled/delivery status after reload with clean console and network

  @sms-inbound-rules-and-bulk-approval
  Scenario: Admin configures inbound SMS auto-reply rule and bulk SMS manager approval threshold
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens "قوانین پیامک", creates rule "ثبت نام محصول جدید" matching text "دقیقاً برابر" "۱" with actions "افزودن فرستنده" and "پاسخ‌دهی اتوماتیک", and enables it
    And admin opens "قوانین ارسال گروهی", enables manager approval for more than "۱۰" recipients, and saves
    Then matching inbound webhook SMS creates/links the contact and logs an auto-reply, and bulk sends exceeding 10 recipients enter pending manager approval after reload with clean console and network
