# Out of scope for v1 — standalone module deferred to v2
@planned @v2 @deferred @ticketing @portal
Feature: Ticketing System and Customer Portal (FAQ, Internal vs Portal Reply, Closure Survey)

  @scenario-50
  Scenario: Customer submits a portal ticket after viewing department FAQ and agent separates internal notes from portal replies
    Given customer logs into the customer portal with OTP, selects a department, views FAQ, and submits a ticket with attachment
    When support agent opens the created ticket card in the support pipeline, posts an internal "@mention" note (without "نمایش در پرتال"), and then posts a reply with "نمایش در پرتال" enabled
    Then only the portal-visible reply is displayed to the customer and an SMS notification is queued

  @scenario-51
  Scenario: Closing a ticket card automatically dispatches a satisfaction survey and logs the rating
    Given support agent closes an open ticket card
    Then a satisfaction survey is sent automatically and the customer's submitted rating appears on the ticket card after reload with clean console and network
