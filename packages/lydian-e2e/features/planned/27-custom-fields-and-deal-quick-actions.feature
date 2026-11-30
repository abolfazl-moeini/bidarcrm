@planned @wave-1 @custom-fields
Feature: Custom Fields Management in Settings (5 Entities) and Deal Sidebar Quick Actions

  Scenario: Sales manager creates a single-select custom field in Settings and uses it on Deal Detail
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin opens "فیلدها" tab, selects "معاملات" sub-tab, and clicks "ایجاد فیلد جدید"
    And admin creates single-select field "نوع پرداخت مشتری" with options "نقدی", "کارت به کارت" and checks "همیشه در بخش راست پرونده نمایش داده شود"
    And admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله فیلد سفارشی" with amount "15000000" from Kanban
    And admin edits custom field "نوع پرداخت مشتری" to "کارت به کارت" in DealSidebar and saves
    Then admin proves UI contains "کارت به کارت" after reload with clean console and network
