@planned @wave-4 @reports @reports-center
Feature: Comprehensive Didar Reports Center (نشانگر, Deals, Sales, Activities, and Care Cards Analytics)

  @reports-neshangar @scenario-38
  Scenario: Sales manager monitors 12 KPI cards on "نشانگر" with global filters, count/amount toggle, and drill-down
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/reports" and opens "نشانگر"
    And admin configures global filters for Jalali date range ("سال جاری"), pipeline ("فروش"), and users ("همه کاربران")
    Then all 12 KPI cards render ("معاملات ورودی", "فروش موفق", "معاملات شکست خورده", "نحوه پخش معاملات ورودی", "بهترین فروشنده‌ها", "اصلی‌ترین دلایل شکست", "معاملات ورودی در مراحل کاریز", "نرخ و سرعت تبدیل", "تعداد مشتری ناراضی از همکاران", "بهترین شیوه‌های آشنایی", "فعالیت‌های انجام شده", "فعال‌ترین همکاران")
    When admin toggles "تعداد / مبلغ", clicks "بیشتر / کمتر", and clicks "نمودار کامل" on a KPI card
    Then the card values update and "نمودار کامل" navigates to the corresponding detailed report with clean console and network

  @reports-deals-analysis
  Scenario: Sales manager inspects incoming deals, stage funnel, conversion rate/velocity, and deal loss by stage
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin sets global sidebar filters for pipeline, team, and date range in "/reports"
    And admin inspects "تحلیل معاملات" ← "معاملات ورودی" (with group/product filter and monthly aggregation), "معاملات در مراحل کاریز" ("تحلیل کاریز" funnel), "نرخ تبدیل" (with "?" calculation help), "سرعت تبدیل", "شیوه آشنایی معاملات ورودی", and "دلایل شکست معاملات ورودی" ("بر محور مراحل کاریز")
    Then stacked charts, funnel drop-off percentages, won/lost velocity bars, and stage-level loss tooltips render accurately with clean console and network

  @reports-sales-activities-cards @scenario-68
  Scenario: Sales manager inspects Sales by Product, Activities by Working Hours (09:00-23:00), and Care Cards Team Performance
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens "تحلیل فروش" ← "گزارش کلی فروش" ("بر محور محصول", mode "مبلغ")
    And admin opens "تحلیل فعالیت‌ها" ← "فعالیت‌ها" ("بر اساس ساعات کاری")
    And admin opens "گزارشات کارت‌ها" ← "کارت‌های ورودی", "سرعت بسته شدن", and "عملکرد تیم" (rottenness by stage and ticket survey tabs)
    Then all charts render with accurate tooltips and clicking a bar opens the underlying filtered records with clean console and network
