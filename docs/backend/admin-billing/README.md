# Sawiha frontend guide: admin modules and checkout

How to build the admin screens for enablers, subscriptions, junior seats and payments, and the enabler checkout page. The JSON examples were captured from the API with made-up data.

**Read `01-api-basics.md` first.** Every other file relies on it.

| File                                             | Read it when you build                                                                       |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| [01-api-basics.md](01-api-basics.md)             | Anything: login, language, errors, paging, dates, enums                                      |
| [02-enablers.md](02-enablers.md)                 | Enabler list and enabler page                                                                |
| [03-subscriptions.md](03-subscriptions.md)       | Subscription list and details, extend, expire, cancel                                        |
| [04-junior-seats.md](04-junior-seats.md)         | Giving juniors a seat and freeing seats                                                      |
| [05-payments.md](05-payments.md)                 | Payment list and details                                                                     |
| [06-enabler-checkout.md](06-enabler-checkout.md) | Buying or upgrading a plan, and the return from Stripe                                       |
| [07-latest-changes.md](07-latest-changes.md)     | Changes from 24 December 2026: join rules, points, Stripe return, plan duration, invitations |

"Enabler" is the API name for the user the website calls "contributor". "Seat" means a junior's place in a subscription.

## Breaking changes: check existing pages

1. **Reset password needs the token from the email.** `POST /api/account/update-password` now rejects requests without it. The email link opens `/auth/verify-reset-password?email=...&token=...`. Read `token` from the URL and send it:

   ```json
   {
     "email": "sara@example.com",
     "password": "<new password>",
     "confirmPassword": "<new password>",
     "token": "<token from the link>",
     "recaptchaToken": "<recaptcha token>"
   }
   ```

   Read the token with `URLSearchParams.get('token')` and send that value unchanged. A wrong or expired token returns 400.

2. **Adding a lookup needs an admin token.** `POST /api/Lookup/Career`, `/api/Lookup/Category`, `/api/Lookup/Duration`, `/api/Lookup/Level`, `/api/Lookup/Skill` and `/api/Lookup/Tool` return 401 without a token and 403 for other users. Reading lookups is still public.

3. **Deleting an enabler can be refused.** `DELETE /api/Enabler/delete/{id}` returns 422 while the enabler has an active subscription.

4. **Accounts can be deactivated.** Login then returns 403 with a message to show. An open session stops working too: see [Deactivated accounts](01-api-basics.md#deactivated-accounts).

5. **Messages follow `Accept-Language`.** Send `ar` or `en-US` on every request. Without it, messages are in English.

`GET /api/Enabler/get-all` also has new filters and fields. The old ones still work.

## Screens

| Screen                                                          | Main endpoint                              | Guide  |
| --------------------------------------------------------------- | ------------------------------------------ | ------ |
| Enablers list                                                   | `GET /api/Enabler/get-all`                 | 02     |
| Enabler page: Overview, Subscriptions, Juniors, Payments tabs   | `GET /api/admin/enabler/{id}/overview`     | 02     |
| Subscriptions list                                              | `GET /api/admin/package-subscription`      | 03     |
| Subscription page: details, features, juniors, payment, history | `GET /api/admin/package-subscription/{id}` | 03, 04 |
| Payments list and details                                       | `GET /api/admin/payment`                   | 05     |
| Enabler plans page and payment result                           | `POST /api/payments/confirm`               | 06     |

## Known limits

- **Token refresh doesn't work yet** (bug 6782). Login returns `refreshToken: null`. When the token expires, after 7 days, send the user to login.
- **Validation messages are in English only**, for example `[Reason]:The Reason field is required.` Validate in the form first and show your own text.
- **No refunds or payment retries.** Don't add buttons for them.
- **Subscriptions may not expire by themselves.** Automatic expiry is off until the backend team turns it on, so an `Active` subscription can have an `endDate` in the past. Show `status` as the truth and highlight the past date.
