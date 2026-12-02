@planned @wave-4 @reports @loss-reasons-analytics
Feature: Five-Axis Deal Loss Reasons Report in Sales Analytics (تحلیل فروش ← دلایل عدم موفقیت فروش)

  @scenario-27
  Scenario: Sales manager analyzes lost deals across five analytical axes with numeric breakdown table
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/reports" and opens "تحلیل فروش" ← "دلایل عدم موفقیت فروش"
    And admin sets the top-right Jalali date filter and switches across "بر محور زمان", "بر محور دلایل", "بر محور کاربران", "بر محور مراحل کاریز", and "بر محور محصول"
    And admin applies filters "همه کاربران", "همه شیوه‌های آشنایی", "همه فروش‌ها", "همه گروه‌ها", period "ماهانه", toggles "تعداد" / "مبلغ", and toggles chart series visibility
    Then the loss reasons chart and the numeric breakdown table ("تعداد" and "مبلغ (ریال)") update accurately with print button available and clean console and network
