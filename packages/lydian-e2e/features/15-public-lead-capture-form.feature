Feature: Public Web Lead Capture Form End-to-End Flow

  Scenario: Admin copies Lead Capture form URL and a guest visitor submits a lead without login
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin copies the Lead Capture URL from Settings, opens it as a guest, and submits lead "مشتری وب" with phone "09123336789"
    And admin navigates via sidebar to "/leads"
    Then admin proves UI contains "مشتری وب" after reload with clean console and network
