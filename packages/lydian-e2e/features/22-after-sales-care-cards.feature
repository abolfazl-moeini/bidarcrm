@planned @wave-4 @cards
Feature: After-Sales Care Cards Pipeline (کاریز کارت‌ها)

  Scenario: Support specialist creates a care card from a won deal and progresses it to closed
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله مراقبت پس از فروش" with amount "30000000" from Kanban
    And admin clicks "افزودن کارت" in DealSidebar and saves care card in "مراقبت و نظرسنجی"
    And admin navigates via sidebar to "/cards"
    And admin drags care card to "تماس نظرسنجی" and clicks "بستن کارت"
    Then admin proves UI contains "بسته شده" after reload with clean console and network

  @scenario-52
  Scenario: Manager configures card pipeline type and creates internal/customer card with priority flag and related users
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/cards" and configures a pipeline with type "فعالیت‌محور" or "کانبان"
    And admin clicks "افزودن کارت", sets title "نصب و راه‌اندازی مشتری", priority "بالا" (red flag), due date, related users, and description and clicks "ذخیره کارت"
    Then the card appears in the target stage with red priority flag and its initial description is logged as a note in the card timeline after reload with clean console and network
