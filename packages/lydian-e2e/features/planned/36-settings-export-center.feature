@planned @wave-3 @settings @export
Feature: Settings Export Center (7 Modules) and 30-Day Download History Table

  @scenario-37
  Scenario: Admin queues a multi-module Excel export in Settings and downloads the file from history
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "اکسپورت"
    And admin selects entities from "شرکت‌ها", "اشخاص", "معاملات", "کارت‌ها", "محصولات", "فعالیت‌ها", and "یادداشت‌ها" and clicks "شروع اکسپورت"
    Then a new job row appears in "لیست اکسپورت‌های انجام شده" with columns "تاریخ اکسپورت", "نوع اکسپورت", "تعداد", "مسئول اکسپورت", and "لینک دانلود (اعتبار تا ۳۰ روز)"
    And clicking "دانلود" downloads a valid XLSX file containing standard and custom fields after reload with clean console and network
