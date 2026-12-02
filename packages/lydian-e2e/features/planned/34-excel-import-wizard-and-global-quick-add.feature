@planned @wave-3 @settings @import
Feature: Multi-Entity Excel/CSV Import Wizard, Value Mapping Modal, Import History and Header Quick-Add (+)

  @scenario-33 @scenario-36
  Scenario: Admin uploads Excel/CSV, selects sheet, validates required fields, handles malformed rows, and checks import history
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "ایمپورت" ← "شروع ایمپورت"
    And in Stage 1 admin clicks "انتخاب فایل اکسل یا CSV", picks sheet "Sheet1", checks "ردیف اول فایل اکسل من تیتر اصلی ستون می‌باشد، ایمپورتش نکن", and verifies column/row count preview
    And in Stage 2 admin verifies red validation banner appears until required fields ("نام خانوادگی مشتری", "تلفن همراه مشتری") are mapped
    And in Stage 3 admin selects "ادغام کن" and clicks "شروع ایمپورت"
    Then a new row appears in "تاریخچه ایمپورت‌ها" with status "تمام شده", clicking "جزییات" reports created/updated/error counts (flagging empty-name or scientific-notation phone rows without aborting), and imported contacts show "امروز" badge in "/contacts" after reload

  @import-multi-entity-and-value-mapping
  Scenario: Admin imports linked contact, company, deal, note, and activity using Value Mapping ("تبدیل مقادیر")
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin uploads a multi-entity Excel file in "تنظیمات" ← "ایمپورت" and maps columns across "شخص", "شرکت", "معامله", "یادداشت", and "فعالیت"
    And admin clicks the pencil icon on mapped enum columns ("کاریز معامله", "مرحله کاریز معامله", "مسئول معامله", "وضعیت معامله", "نوع فعالیت") and maps Excel values in the "تبدیل مقادیر" modal
    And admin executes the import and navigates to "/kanban"
    Then imported deals appear in the mapped pipeline stages with linked contact, account, timeline note, and scheduled activity after reload with clean console and network

  @global-quick-add
  Scenario: Header "+" menu provides global quick-add for Person, Company, Deal, and Card
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin clicks the global "+" button in the top header
    Then the quick-add menu shows "افزودن شخص", "افزودن شرکت", "افزودن معامله", and "افزودن کارت" and clicking "افزودن شخص" opens the contact creation modal with clean console and network
