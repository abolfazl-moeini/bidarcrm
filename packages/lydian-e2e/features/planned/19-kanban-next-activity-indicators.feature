@planned @wave-1 @kanban
Feature: Kanban Next-Activity Color Indicators and Today-and-Overdue Filter

  Scenario: Sales rep filters Kanban by today-and-overdue activities and schedules next activity from deal card
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله پیگیری رنگی" with amount "15000000" from Kanban
    And admin returns to "/kanban" and verifies yellow no-activity warning icon on "معامله پیگیری رنگی"
    And admin clicks the activity status icon on "معامله پیگیری رنگی" and schedules "تماس" for 7 days ahead
    And admin enables Kanban filter "امروز و تاریخ گذشته"
    And admin opens "فیلتر کاریز", filters by assignee "Admin", and clicks "حذف فیلتر"
    Then admin proves "معامله پیگیری رنگی" shows gray future indicator "۷ روز مانده" and is hidden under "امروز و تاریخ گذشته"

  @scenario-35
  Scenario: Sales rep filters Kanban for deals without activities and rotten deals with yellow card highlight
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    And admin prepares an overdue stale deal named "معامله راکد آزمون"
    When admin navigates via sidebar to "/kanban" and clicks "فیلتر کاریز"
    And in the "فیلترها" tab, admin configures "برچسب", "شیوه آشنایی", "زمان ثبت معامله", "نوع معاملات" and enables "معاملاتی که فعالیتی روی آنها نیست" and "نمایش معاملات فاسد شده"
    Then deals with no next activity are filtered and rotten deals display a yellow card background, and clicking "حذف فیلتر" restores the full board
