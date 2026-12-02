@planned @wave-3 @activities
Feature: Activities Ownership Filter, Weekly Hourly Calendar, Recurring and Periodic Follow-Up

  Scenario: Sales manager filters activities by assignee and ownership and creates a recurring activity with reminder
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/activities"
    And admin opens "فیلتر فعالیت" and selects ownership "فعالیت‌های من به دیگران"
    And admin opens "ثبت فعالیت", enables "این فعالیت تکرار شود" and "یادآور", and saves
    Then admin proves UI contains "فعالیت" after reload with clean console and network

  @activities-list-table-and-filters
  Scenario: Activities list displays Didar columns, quick/custom date ranges, activity-type strip, and advanced ownership drawer
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/activities"
    Then the activities table shows columns "عنوان فعالیت", "مسئول انجام", "تاریخ فعالیت", "اشخاص و افراد مرتبط", "معامله مرتبط" and "کارت مرتبط"
    When admin clicks "تا آخر هفته" and then "تاریخ دیگر" with start/end Jalali dates and clicks "تایید"
    And admin clicks "تماس" in the horizontal activity-type filter bar
    And admin opens "فیلتر فعالیت", selects assignee, sets status to "انجام نشده" and delegation to "فعالیتهای من به دیگران"
    Then the active filter badge count appears on "فیلتر فعالیت" and matching activities are listed with "حذف فیلتر" reset available

  @activities-weekly-calendar
  Scenario: Activities weekly hourly calendar displays Saturday-Friday columns with navigation and type filter
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/activities" and switches view to "تقویم"
    Then the weekly hourly calendar displays columns from "شنبه" to "جمعه" with hourly slots and current-time indicator
    When admin navigates weeks with "<" / ">" / "امروز" and filters by activity type "جلسه"
    Then scheduled meetings render in their exact day and hour slot
