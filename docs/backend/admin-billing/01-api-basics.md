# API basics

## Requests

| Environment | Base URL                     |
| ----------- | ---------------------------- |
| Development | `https://dev-api.sawiha.com` |

The routes in this guide are on `rename-project-sawiha`. Check with the backend team that they are deployed before you test against the development server.

Send these headers:

```http
Authorization: Bearer <accessToken>
Accept-Language: ar
Content-Type: application/json
```

- GET filters go in the query string. Leave a filter out when it is empty.
- Field names are camelCase in JSON. Query names are not case sensitive.

### Login

`POST /api/User/Login` with `{ "email": "...", "password": "..." }`

```json
{
  "accessToken": "<jwt>",
  "refreshToken": null,
  "expires": 1798578943
}
```

`expires` is in Unix **seconds**, so use `new Date(expires * 1000)`. All `/api/admin/...` routes need a SuperAdmin account.

## Responses

A single item, list or value is returned directly, with no wrapper. An action returns `true`.

Paged lists have this shape. Note that `pg_total` is not camelCase, and it counts all matching rows, not pages.

```ts
export interface PagedResponse<T> {
  data: T[];
  pageNumber: number;
  pageSize: number;
  pg_total: number;
}

export interface PagedQuery {
  PageNumber?: number; // from 1, default 1
  PageSize?: number; // 1 to 30, default 10
  SearchText?: string;
}
```

Paged responses contain other fields too (`status`, `code`, `httpErrorCode`, `errorMessage`, `referenceCode`, `isSucceeded`). Ignore them. The admin lists in this guide are sorted newest first, and sorting can't be changed.

## Errors

```ts
export interface ApiError {
  code: string;
  errorMessage: string;
  referenceCode?: string | null;
}
```

Example (422):

```json
{
  "code": "OPERATION_FAILED",
  "errorMessage": "The subscription has reached its maximum number of juniors",
  "referenceCode": null
}
```

Decide what to do from the **HTTP status**, not from `code`: many errors share the code `OPERATION_FAILED`.

| Status | Meaning                             | What to do                                                   |
| ------ | ----------------------------------- | ------------------------------------------------------------ |
| 400    | A value is wrong or missing         | Show it on the form                                          |
| 401    | No token, or it expired             | Go to login. On the login page: wrong email or password      |
| 403    | Not allowed, or account deactivated | Show `errorMessage`                                          |
| 404    | Not found                           | Show "not found" and a link back to the list                 |
| 409    | Conflicts with the current data     | Show `errorMessage` and reload the data                      |
| 422    | A business rule refuses it          | Show `errorMessage` and keep the dialog open                 |
| 502    | Stripe can't be reached             | Show `errorMessage` and a "Try again" button                 |
| 500    | Server error                        | Show a general error, plus `referenceCode` when there is one |

`errorMessage` can be empty, for example on 401, so always have a default text. A POST or PUT with a required body but no `Content-Type: application/json` returns 415.

### Deactivated accounts

- Login returns **403** with "This account has been deactivated". Show it on the login page.
- For a session that is already open, new routes return 403. Some older routes, such as `GET /api/Enabler-package`, return **400** with the code `INVALID_EMAIL_OR_PASSWORD`. Outside the login page, treat that code like a 403.

## Dates

- Dates have no time zone, for example `2026-12-22T22:15:44`. They are Riyadh time (UTC+3). Show them as they are; don't convert them to the browser's time zone.
- **Never send `date.toISOString()`.** It ends in `Z`, and the server shifts the time before saving. In testing, `2027-04-30T00:00:00.000Z` was saved as `2027-04-30T03:00:00`.
- Date filters are whole days and include both ends: `StartFrom=2026-12-01&StartTo=2026-12-31`. A "from" date after its "to" date returns 400.

```ts
const pad = (n: number) => String(n).padStart(2, "0");

/** For filters: 2026-12-31 */
export const toApiDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
```

## Enums

Enums are sent and received as **numbers**. The labels are suggestions; the API doesn't return them.

```ts
export enum SubscriptionStatus {
  Pending = 1,
  Active = 2,
  Failed = 3,
  Expired = 4,
  Cancelled = 5,
}
export enum PaymentStatus {
  Pending = 1,
  Succeeded = 2,
  Failed = 3,
}
export enum ProviderState {
  Pending = 1,
  Paid = 2,
  Failed = 3,
}
export enum DurationType {
  Daily = 1,
  Weekly = 2,
  Monthly = 3,
  Annual = 4,
}
export enum FeatureKey {
  Count = 1,
  Boolean = 2,
}
export enum AuditAction {
  PaymentConfirmed = 1,
  PaymentFailed = 2,
  ReplacedByNewSubscription = 3,
  Extended = 4,
  Expired = 5,
  Cancelled = 6,
}
```

`ProviderState` and `PaymentStatus` use different names for 2: `Paid` and `Succeeded`.

| Subscription status | English         | Arabic          | Colour |
| ------------------- | --------------- | --------------- | ------ |
| 1                   | Pending payment | في انتظار الدفع | Amber  |
| 2                   | Active          | نشط             | Green  |
| 3                   | Payment failed  | فشل الدفع       | Red    |
| 4                   | Expired         | منتهي           | Grey   |
| 5                   | Cancelled       | ملغي            | Grey   |

| Payment status | English   | Arabic       | Colour |
| -------------- | --------- | ------------ | ------ |
| 1              | Pending   | قيد الانتظار | Amber  |
| 2              | Succeeded | ناجحة        | Green  |
| 3              | Failed    | فاشلة        | Red    |

| Audit action | English                  | Arabic                 |
| ------------ | ------------------------ | ---------------------- |
| 1            | Payment confirmed        | تم تأكيد الدفع         |
| 2            | Payment failed           | فشل الدفع              |
| 3            | Replaced by a newer plan | تم استبداله بباقة أحدث |
| 4            | Extended                 | تم التمديد             |
| 5            | Expired                  | انتهى                  |
| 6            | Cancelled                | تم الإلغاء             |

| Duration type | English | Arabic |
| ------------- | ------- | ------ |
| 1             | Day     | يوم    |
| 2             | Week    | أسبوع  |
| 3             | Month   | شهر    |
| 4             | Year    | سنة    |

A feature with key `Count` (1) has a limit in `limitCount`. A feature with key `Boolean` (2) is simply included, so don't show a number.

## Rules for every screen

- In Arabic use `nameAr` and right-to-left layout; in English use `nameEn`. If one is empty, show the other.
- Show amounts with their currency and two decimals, for example `100.50 SAR`.
- Disable a dialog's confirm button while its request runs.
- After an action succeeds, load the data again instead of changing it on the page.
- Every "reason" field is required, up to 500 characters. Don't accept only spaces.
- Every list needs a loading state, an empty state ("No results" with a "Clear filters" button) and an error state with "Try again".
- Go back to page 1 when a filter or the search text changes.
