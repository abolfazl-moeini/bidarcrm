@wave-3 @settings @import
Feature: Multi-Entity Excel/CSV Import Wizard, Value Mapping Modal, Import History and Header Quick-Add (+)

  @scenario-33 @scenario-36
  Scenario: Admin uploads Excel/CSV, selects sheet, validates required fields, handles malformed rows, and checks import history
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin selects the "ایمپورت" tab and starts the import wizard
    And admin uploads the malformed-contact CSV fixture and verifies the row preview
    And admin maps contact last name and phone number and reviews valid and invalid rows
    And admin runs the import with duplicate merging enabled
    Then the import history shows its result and detailed row errors, and imported contacts show the "امروز" badge after reload

  @import-multi-entity-and-value-mapping
  Scenario: Admin imports linked contact, company, deal, note, and activity using Value Mapping ("تبدیل مقادیر")
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin uploads a multi-entity CSV file in settings import and maps contact, company, deal, note, and activity columns
    And admin maps source enum values using the inline "تبدیل مقادیر" controls
    And admin executes the import and navigates to "/kanban"
    Then imported deals appear in the selected pipeline stages with linked contact, account, timeline note, and activity after reload

  @global-quick-add
  Scenario: Header "+" menu provides global quick-add for Person, Company, Deal, and Card
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin clicks the global "+" button in the top header
    Then the quick-add menu shows "افزودن شخص", "افزودن شرکت", "افزودن معامله", and "افزودن کارت" and clicking "افزودن شخص" opens the contact creation modal with clean console and network
