@planned @wave-4 @settings @webform
Feature: Advanced Webform Builder with Round-Robin Fair Lead Distribution and Embed/QR Sharing

  @scenario-48
  Scenario: Admin builds a webform with round-robin assignees, title prefix, and verifies public submission distribution
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "فرم‌ساز" ← "افزودن وب فرم جدید"
    And admin sets output entity "معامله", target pipeline/stage, required fields, title prefix, lead source, and selects multiple reps for round-robin distribution
    And admin copies the direct link / iframe / QRCode from "اشتراک‌گذاری" and submits two public lead forms
    Then two deals are created with the configured prefix and lead source and assigned fairly across the selected reps after reload with clean console and network
