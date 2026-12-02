Feature: Didar Settings Product Creation and Customer Group Filtering

  Scenario: Admin creates a product in Settings and filters Contacts by VIP group
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin creates a product "پکیج سئو دیدار" with price "35000000" in Settings
    And admin navigates via sidebar to "/contacts"
    And admin filters Contacts by customer group "ویژه (VIP)" and resets to "همه مخاطبان"
    Then admin proves UI contains "مخاطبان" after reload with clean console and network
