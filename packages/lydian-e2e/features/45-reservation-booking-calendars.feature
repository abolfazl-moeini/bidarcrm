@wave-4 @reservation @calendar
Feature: Online and Phone Reservation Booking Calendars with Public and Personalized Customer Links

  Scenario: Admin configures a public booking calendar and a customer reserves a free time
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin enables a public reservation calendar for the next day
    And a customer books the first available time from the public calendar
    Then the reservation remains scheduled after reload and the booking requests have clean console and network

  Scenario: A contact receives a personalized booking link with their details prefilled
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin generates a reservation link from an existing contact profile and books a slot
    Then the personalized booking is linked to that contact and keeps their details after reload
