@planned @wave-2 @contacts @accounts
Feature: Unified Contacts and Accounts Directory, Alphabet/Group Filters, Pinning and Bulk Merge

  @scenario-30
  Scenario: Sales rep uses 3-mode switcher, alphabet bar, right sidebar filters, drawer, and card pinning
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/contacts"
    And admin toggles display mode between "اشخاص", "اشخاص و شرکت‌ها", and "شرکت‌ها" and switches tabs "اشخاص من" and "همه"
    And admin filters by alphabet bar "همه، الف، ب، ...", customer group "گروه‌بندی", pins "پین‌ها", and saved filters "فیلترهای ذخیره‌شده"
    And admin clicks the pin icon on a contact card
    Then the pinned card shows a colored pin badge, appears under "پین‌ها" after reload, and "حذف فیلتر" restores the full list with clean console and network

  @scenario-32 @scenario-53
  Scenario: Sales manager bulk updates group/assignee, merges two duplicate contacts, exports with notes, and triggers bulk SMS
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/contacts" and selects two duplicate contact cards
    And admin clicks "ادغام ۲ مورد انتخابی" and confirms merging records
    Then linked deals, activities, and notes transfer atomically to the surviving contact with no duplicate remaining after reload
    When admin selects contacts via "انتخاب این صفحه", bulk updates "مسئول" and "گروه‌بندی" via "بروزرسانی", and verifies bulk export with "افزودن فعالیت‌ها و یادداشت‌ها به خروجی", bulk SMS, and bulk delete controls
    Then all bulk actions execute with clean console and network
