@planned @wave-3 @deals-list
Feature: Deals List View, Combined/Custom-Field Filtering, Bulk Edit, Reassign and Export

  Scenario: Sales manager switches Deals to List view, filters by custom field, bulk updates assignee, and exports CSV
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin switches Deals view from "کاریز" to "لیست"
    And admin filters Deals list by custom field "نوع پرداخت مشتری" equals "کارت به کارت"
    And admin selects all matching deals, bulk updates assignee, and exports selected deals to CSV
    Then admin proves UI contains "معامله جاری" after reload with clean console and network

  @scenario-28
  Scenario: Combined filtering in Deals List view with filter drawer, custom field operators, and status KPI cards
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban" and switches Deals view from "کاریز" to "لیست"
    And admin clicks "فیلتر معاملات", filters by "برچسب", "احتمال", "شیوه آشنایی", "دلیل شکست", assignee tab "مسئول", and date preset "ماه جاری" then clicks "تایید"
    And admin combines top-bar filters for "کاریز", "همه مراحل", "گروه محصول" and custom field operator "برابر با"
    And admin clicks the "معامله جاری" KPI card above the list
    Then the active filter count badge updates on "فیلتر معاملات", matching deals are displayed, and the four KPI cards ("معامله جاری", "معامله ناموفق", "معامله موفق", "تعداد کل") reflect updated counts and Rial totals

  @scenario-29
  Scenario: Bulk edit, bulk export with activities/products, bulk SMS, and bulk delete in Deals List view
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban" and switches Deals view from "کاریز" to "لیست"
    And admin selects multiple deals using row checkboxes or "انتخاب این صفحه" / "انتخاب همه"
    And admin uses the bulk actions panel to update "مسئول", "امنیت", "برچسب" or "کاریز" and clicks "بروزرسانی"
    And admin ticks "فعالیتها و یادداشتها هم اکسپورت گرفته شود" and "محصولات هم اکسپورت گرفته شود" and clicks export selected deals
    Then bulk update and export requests succeed, and buttons "ارسال پیامک به اشخاص N معامله انتخابی" and "حذف" are available in the bulk actions panel
