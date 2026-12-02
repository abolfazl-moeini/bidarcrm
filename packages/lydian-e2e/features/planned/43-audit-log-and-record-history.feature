@planned @wave-4 @settings @audit-log @security
Feature: Centralized Audit Log (تنظیمات ← سوابق) and Per-Record History Tab

  @scenario-54 @security
  Scenario: Admin inspects per-record history and centralized audit logs while non-admin users are denied access
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin edits a deal and clicks the "سابقه" tab inside the deal detail page
    Then the field-level change event appears with timestamp and actor name
    When admin navigates via sidebar to "/settings" and opens "سوابق", filtering by user and action type ("ایجاد", "ویرایش", "حذف", "ادغام", "ورود و خروج")
    Then matching system audit events display accurately and non-admin requests to the audit log endpoint return 403 with clean console and network
