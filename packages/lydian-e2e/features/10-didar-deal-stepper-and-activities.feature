Feature: Didar Deal Detail Stepper Progression and Call Logging

  Scenario: Admin creates a deal, advances stage via stepper, and logs a phone call
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله پیگیری دیدار" with amount "18000000" from Kanban
    And admin advances deal stage via stepper to "پیگیری و مذاکره" and logs a call "تماس اولیه با مشتری برقرار شد"
    Then admin proves UI contains "پیگیری و مذاکره" after reload with clean console and network
