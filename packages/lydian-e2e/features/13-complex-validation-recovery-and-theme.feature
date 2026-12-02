Feature: Complex Adversarial Validation Recovery, Loss Reason Rollback, CSV Export and Theme Persistence

  Scenario: Admin tests form error recovery, CSV BOM export, LossReasonModal cancel and submit, and dark mode persistence
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/contacts"
    And admin creates a contact with empty and invalid nationalCode recovery for "نیما" "شریفی"
    And admin exports CSV and verifies UTF-8 BOM response
    And admin navigates via sidebar to "/accounts"
    And admin creates an account with invalid nationalId recovery for "گروه صنعتی برنا"
    And admin exports CSV and verifies UTF-8 BOM response
    And admin navigates via sidebar to "/kanban"
    And admin creates a deal named "پروژه آزمایشی شکست" with amount "12000000" from Kanban
    And admin navigates via sidebar to "/kanban"
    And admin drags deal from column 0 to Lost column and cancels LossReasonModal
    And admin drags deal from column 0 to Lost column and submits reason "قیمت بالا بود"
    And admin navigates via sidebar to "/reports"
    And admin opens global search with "Control+k" and searches "برنا"
    And admin closes global search with Escape and verifies no focus bounce
    And admin toggles Dark Mode, reloads, verifies persistence, and restores Light Mode
    Then admin proves UI contains "گزارش" after reload with clean console and network
