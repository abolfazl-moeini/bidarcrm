# Out of scope for v1 — standalone module deferred to v2
@planned @v2 @deferred @settings @automation
Feature: Event-Condition-Action Workflow Automation Engine (تنظیمات ← اتومیشن)

  @scenario-62
  Scenario: Admin builds an active automation with AND/OR conditions, chained time delays, dynamic actions, and execution logs
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "اتومیشن" ← "ایجاد اتومیشن جدید"
    And admin selects trigger event (create/edit Deal, Card, or Contact), defines AND/OR conditions, adds time delay, chains actions (create activity, note, card, SMS), and activates the automation
    Then triggering the matching event executes chained actions after the delay and logs step details in "تنظیمات" ← "اتومیشن" ← "سوابق" after reload with clean console and network
