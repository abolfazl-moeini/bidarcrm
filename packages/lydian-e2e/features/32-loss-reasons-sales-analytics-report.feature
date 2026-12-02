@wave-4 @reports @loss-reasons-analytics
Feature: Five-Axis Deal Loss Reasons Report in Sales Analytics (تحلیل فروش ← دلایل عدم موفقیت فروش)

  @scenario-27
  Scenario: Sales manager analyzes lost deals across five analytical axes with numeric breakdown table
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/reports" and opens "تحلیل فروش" ← "دلایل عدم موفقیت فروش"
    And admin switches across loss-analysis axes "بر محور زمان", "بر محور دلایل", "بر محور کاربران", "بر محور مراحل کاریز", and "بر محور محصول"
    And admin applies loss-analysis filters "همه کاربران", "همه شیوه‌های آشنایی", "همه فروش‌ها", "همه گروه‌ها", period "ماه جاری", custom Jalali range "۱۴۰۵/۰۱/۰۱" through "۱۴۰۵/۱۲/۲۹", and toggles between "تعداد" and "مبلغ" plus chart visibility
    Then loss-analysis chart and numeric table match the API with print available and clean console and network
