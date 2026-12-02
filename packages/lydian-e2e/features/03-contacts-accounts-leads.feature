Feature: Contacts, Accounts and Leads Flows

  Scenario: Admin creates contact and legal account and checks leads page
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/contacts"
    And admin creates a contact "آرش" "پارسیان" with phone " 0912-345-6789 "
    And admin navigates via sidebar to "/accounts"
    And admin creates an account "شرکت سپهر پرداز" with nationalId "10101234565"
    And admin navigates via sidebar to "/leads"
    Then admin proves UI contains "سرنخ" after reload with clean console and network
