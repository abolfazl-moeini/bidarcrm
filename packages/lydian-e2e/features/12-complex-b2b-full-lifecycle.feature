Feature: Complex Multi-Module B2B Enterprise Sale Lifecycle

  Scenario: Admin executes full B2B CRM lifecycle from product setup and lead conversion to Kanban, deal items, activities, and reports
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin creates a product "پکیج سازمانی آفتاب" with price "45000000" in Settings
    And admin navigates via sidebar to "/accounts"
    And admin creates an account "هلدینگ فناوری آفتاب" with nationalId "10101234565"
    And admin navigates via sidebar to "/contacts"
    And admin creates a contact "سهراب" "مرادی" with phone " 0912-777-6789 "
    And admin navigates via sidebar to "/leads"
    And admin creates a lead "کیوان رضایی" with phone "09125556789" and converts it to a deal
    And admin navigates via sidebar to "/kanban"
    And admin creates a deal named "قرارداد استقرار آفتاب" with amount "90000000" from Kanban
    And admin adds a product item on the open deal detail page
    And admin logs a note "مذاکره فنی و تایید نیازمندی‌ها انجام شد" on the open deal detail page
    And admin advances deal stage via stepper to "ارسال پیش‌فاکتور" and logs a call "هماهنگی جلسه دمو"
    And admin pins the open deal and checks pinned shortcuts menu
    And admin navigates via sidebar to "/kanban"
    And admin drags the first deal in column 0 to column 1
    And admin navigates via sidebar to "/activities"
    And admin creates a task "ارسال قرارداد نهایی آفتاب" on Activities page and completes it
    And admin cycles through Activities tabs and Jalali calendar months
    And admin navigates via sidebar to "/reports"
    And admin navigates via sidebar to "/dashboard"
    And admin switches Dashboard period to "ماه گذشته" and back to "ماه جاری"
    Then admin proves UI contains "پیشخوان فروش بیدار" after reload with clean console and network
