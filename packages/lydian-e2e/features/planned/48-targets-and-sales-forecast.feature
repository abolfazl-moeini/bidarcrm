@planned @wave-2 @analytics @targets @forecast
Feature: Periodic Targets (هدف‌گذاری) on Deals/Activities and Monthly Sales Forecast (پیش‌بینی فروش)

  @scenario-66
  Scenario: Sales manager creates a monthly won-deal target for a user/team and tracks real-time progress
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/reports" and opens "هدف‌گذاری" ← "افزودن هدف‌گذاری"
    And admin configures a monthly target on won deals (amount or count) for a specific user/team and pipeline and saves
    Then the progress bar and remaining gap update in real time and expired targets appear under "غیرفعال‌ها" after reload with clean console and network

  @scenario-67
  Scenario: Sales manager reviews monthly Sales Forecast calculated from stage probability and expected close date
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin sets an expected close date ("تاریخ احتمالی بستن معامله") and probability on open deals and opens the "پیش‌بینی فروش" tab
    Then each month column displays "مبلغ پیش‌بینی‌شده" (open amount × probability), "مبلغ فروش قطعی", and "مجموع پیش‌بینی مورد انتظار", and bulk date assignment works for deals missing a close date after reload with clean console and network
