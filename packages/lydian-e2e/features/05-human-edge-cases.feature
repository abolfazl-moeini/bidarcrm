Feature: Human Edge Cases across Kanban Loss Modal, Activities Task Creation, and Global Search Navigation

  Scenario: Admin tests LossReasonModal cancellation, task creation, and global search navigation
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin drags deal from column 0 to Lost column and cancels LossReasonModal
    And admin navigates via sidebar to "/activities"
    And admin creates a task "پیگیری سپهر" on Activities page and completes it
    And admin uses global search with "Control+k" and navigates via keyboard to "سپهر"
    Then admin proves UI contains "بیدار" after reload with clean console and network
