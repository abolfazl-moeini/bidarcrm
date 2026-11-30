@planned @wave-1 @contacts-360
Feature: 360-Degree Contact and Account Profile Pages and Conflict-Free Activity Scheduling

  Scenario: Sales rep opens Contact 360 and Account 360 profiles to view employees, open deals, activities, and timeline
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/accounts"
    And admin clicks on an account row to open Account 360 profile "/accounts/:id"
    Then admin sees "معاملات جاری", "کارمندان", and "فعالیت‌های برنامه‌ریزی‌شده" on Account 360
    When admin clicks an employee contact to open Contact 360 profile "/contacts/:id"
    And admin creates a new deal directly from Contact 360 "+" button
    Then admin proves UI contains "معاملات جاری" after reload with clean console and network

  @contact-360-fields-and-timeline
  Scenario: Sales rep updates Contact 360 fields and views aggregated timeline across all deals
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens a Contact 360 profile "/contacts/:id"
    And admin edits contact fields ("وضعیت تاهل", "تحصیلات", "آدرس", "تاریخ تولد" and custom fields) in the right sidebar
    And admin switches left timeline tabs ("همه", "فعالیت‌ها", "یادداشت‌ها", "پیوست‌ها", "سابقه")
    Then the contact custom fields persist after reload and the timeline aggregates interactions across all linked deals

  @account-360-employees-and-cards
  Scenario: Sales rep manages Account 360 open deals, employees, care cards, and schedules conflict-free activity
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens an Account 360 profile "/accounts/:id"
    Then admin sees "معاملات جاری" (with "همه معاملات"), "کارمندان" (with "+" to link/add employee), and "کارت‌های جاری" (with "+" / "همه کارت‌ها")
    When admin opens "افزودن فعالیت جدید" above the timeline, picks a date to view the left "برنامه روزانه" conflict panel, selects a 15-minute slot and duration, and clicks "ذخیره"
    Then the scheduled activity appears in the Account 360 aggregated timeline and in "/activities"
