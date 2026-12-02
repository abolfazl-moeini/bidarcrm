@planned @wave-2 @filters @advanced-filter
Feature: Saved and Shareable Advanced AND/OR Filters with Dynamic Relative Date Conditions and Custom Columns

  @scenario-64 @scenario-65
  Scenario: Sales manager builds, saves, and shares an AND/OR filter with dynamic "X days ago" condition and custom columns
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban" and opens "فیلتر کاریز" ← "فیلتر پیشرفته" ← "+ افزودن فیلتر جدید"
    And admin sets a unique title, defines AND conditions (including dynamic date "۲ روز قبل" or "خالی باشد") and OR conditions, sets visibility "عمومی", and clicks "ذخیره و اعمال"
    And admin customizes displayed table columns via the three-dot column menu
    Then the saved filter appears in "فیلتر را انتخاب کنید", evaluates dynamic relative dates accurately, and persists custom columns after reload with clean console and network
