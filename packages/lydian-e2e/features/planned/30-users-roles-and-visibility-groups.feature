@planned @wave-2 @settings @users-security @rbac
Feature: Users, Operational Roles, and Hierarchical Visibility Groups in Settings

  @scenario-20
  Scenario: Admin invites a new user, activates account via OTP, and views active/inactive user tabs
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "کاربران و امنیت" ← "کاربران"
    Then admin sees remaining seat capacity and "فعال" / "غیر فعال" tabs
    When admin clicks "افزودن کاربر جدید", enters name "سهراب", last name "کیانی", mobile "09123334455", email "sohrab@parsian-co.ir", role "کاربر عادی" and clicks "ارسال دعوتنامه"
    Then the invitation is recorded and upon password setup and mobile OTP verification the user appears under "فعال" after reload with clean console and network

  @scenario-21 @security
  Scenario: Admin configures operational role toggles and verifies restricted user cannot invoke denied actions
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "کاربران و امنیت" ← "دسترسی عملیاتی"
    And admin creates role "کارشناس فروش ارشد", toggles "ایمپورت/اکسپورت اشخاص", "مدیریت معامله/کارت/فعالیت", disables "مشاهده قیمت معاملات دیگر کاربران" and assignee reassignment, and assigns the role to a user
    Then in that user session denied actions are hidden/disabled in UI and rejected with 403 on direct API calls

  @scenario-22 @security
  Scenario: Admin creates hierarchical visibility groups and enforces own vs team record isolation
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "کاربران و امنیت" ← "مجوز مشاهده"
    And admin creates parent group "مدیریت فروش" with child group "تیم فروش تلفنی" and assigns two reps
    And admin sets default visibility for "اشخاص" to "فقط مسئول" and for "معاملات" to "مسئول و همگروهی‌ها" and saves
    Then a rep in "تیم فروش تلفنی" sees teammates' deals while non-owned contacts remain hidden both in UI and API responses after reload with clean console and network
