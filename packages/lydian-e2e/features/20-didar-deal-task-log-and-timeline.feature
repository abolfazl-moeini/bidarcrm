Feature: Deal Detail QuickLogBar Task and Meeting Timeline Persistence

  Scenario: Sales rep logs a next-task and a meeting directly from Deal Detail QuickLogBar
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله پیگیری فعالیت" with amount "22000000" from Kanban
    And admin logs a next-task "ارسال پیش‌فاکتور اصلاحی" and a meeting "جلسه آنلاین بررسی فنی" from QuickLogBar on DealDetailPage
    Then admin proves UI contains "جلسه آنلاین بررسی فنی" after reload with clean console and network
