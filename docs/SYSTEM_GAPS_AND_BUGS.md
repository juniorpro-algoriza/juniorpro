# 🛠️ SAWIHA Platform: Identified Gaps, Bugs & Improvement Recommendations

> **Inspection Scope:** Complete cross-module investigation across Frontend (Next.js 15) and Backend (`https://dev-api.sawiha.com`), covering Authentication, Middleware, Role-Based Routing, Subscriptions, API responses, and UX flows.

---

## 📌 Executive Summary of Findings

During our full lifecycle end-to-end testing across the 4 roles (**Admin**, **Project Manager**, **Contributor**, **Junior**), we identified **8 specific technical and architectural gaps**:

|   Severity    | Issue                                                             | Area                         | Impact                                                                                                                  |
| :-----------: | :---------------------------------------------------------------- | :--------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
|  🔴 **High**  | **Misleading Backend Error Code (`INVALID_EMAIL_OR_PASSWORD`)**   | Backend API Error Handler    | Returns `INVALID_EMAIL_OR_PASSWORD` on role authorization failures instead of `403 FORBIDDEN`.                          |
|  🔴 **High**  | **Contributor Package Sync Disconnect**                           | Subscriptions API            | Admin packages (`/api/admin/package`) are not visible to Contributors on `/api/Enabler-package/subscriptions`.          |
| 🟡 **Medium** | **PM Breadcrumbs & Navigation Pointing to `/admin/*`**            | PM Frontend Pages            | Project Manager views contain hardcoded breadcrumbs and "New" links pointing to `/admin/*` URLs.                        |
| 🟡 **Medium** | **Unauthorized Middleware Redirect Dumps Users to Public Home**   | `middleware.ts`              | Logged-in users who hit unauthorized links are redirected to public `/` instead of their own role dashboard.            |
| 🟡 **Medium** | **Unsubscribed Contributor Triggers 404 on Current Subscription** | Contributor Subscription     | `GET /api/Enabler-package/current-subscription` returns 404 for new contributors without graceful empty state handling. |
| 🟡 **Medium** | **OTP Email Cookie Fragility in Signup Flow**                     | Auth Server Actions          | Email is stored in client cookie during signup; if cleared or opened in a new tab, OTP verification fails.              |
|  🟢 **Low**   | **Missing Arabic Title Fallbacks (`nameAr: null`)**               | Bilingual Display Components | Entities with `nameAr: null` can render blank titles when the app language is toggled to Arabic.                        |
|  🟢 **Low**   | **Enrolled Path Deletion Safeguards**                             | Admin Path Management        | Deleting a learning path that already has active enrolled juniors lacks cascade warnings.                               |

---

## 🔍 Detailed Gap Analysis & Recommended Fixes

### 1. 🔴 Misleading Backend Error Code on Unauthorized Role

- **Location:** Backend API (`https://dev-api.sawiha.com`)
- **Observed Behavior:**
  - When a Project Manager calls `/api/project-manager/Enablers` or an Admin calls `/api/Enabler-package/subscriptions`, the API responds with:
    ```json
    {
      "code": "INVALID_EMAIL_OR_PASSWORD",
      "errorMessage": "Sorry .. User Not Authorized",
      "referenceCode": ""
    }
    ```
- **Why It Is a Problem:**
  - The error `code` is set to `"INVALID_EMAIL_OR_PASSWORD"` even though the user is authenticated with a valid Bearer JWT.
  - If the frontend checks `error.code === "INVALID_EMAIL_OR_PASSWORD"`, it may trigger password-related error toasts or redirect to login instead of showing an authorization warning.
- **Recommended Fix:**
  - Backend should return `HTTP 403 Forbidden` with `code: "FORBIDDEN"` or `"USER_NOT_AUTHORIZED"`.

---

### 2. 🔴 Contributor Package Sync Disconnect

- **Location:** `/api/Enabler-package/subscriptions` vs `/api/admin/package`
- **Observed Behavior:**
  - Admin creates and manages subscription packages under `/api/admin/package` (currently has _"Starter Plan"_ and _"Free Plan"_).
  - However, when a Contributor accesses `/contributor/subscription`, the endpoint `/api/Enabler-package/subscriptions` returns `data: []` (0 packages).
- **Why It Is a Problem:**
  - Contributors cannot see or subscribe to packages created by Admin on their subscription management screen unless packages are linked or synced in the backend.
- **Recommended Fix:**
  - Verify the backend repository mapping between `AdminPackage` and `EnablerPackage` to ensure newly activated admin plans are queryable by contributors.

---

### 3. 🟡 Project Manager Breadcrumbs & Navigation Hardcoded to `/admin/*`

- **Location:**
  - [`app/(pages)/(loged-in)/project-manager/paths/page.tsx`](file:///c:/Users/user/Desktop/Projects%20AZM/Frontend/app/%28pages%29/%28loged-in%29/project-manager/paths/page.tsx#L17-L38)
  - [`app/(pages)/(loged-in)/project-manager/challenges/page.tsx`](file:///c:/Users/user/Desktop/Projects%20AZM/Frontend/app/%28pages%29/%28loged-in%29/project-manager/challenges/page.tsx#L137-L142)
- **Observed Code:**
  ```tsx
  // in project-manager/paths/page.tsx
  <Breadcrumb
    breadcrumbs={[
      { title: "Home", href: "/admin/dashboard" },
      { title: "Learning Paths", href: "/admin/paths" },
    ]}
  />
  <Link href="/admin/paths/new-path">
  ```
- **Why It Is a Problem:**
  - Project Managers have their own dedicated `/project-manager/*` routes.
  - When a PM clicks "Home" or "Learning Paths" in the breadcrumbs, or clicks "New Path", they are abruptly routed into `/admin/*` URLs.
- **Recommended Fix:**
  - Update breadcrumbs and creation links in the `project-manager` folder to use contextual paths:
    - `href: "/project-manager/paths"`
    - `href: "/project-manager/challenges"`

---

### 4. 🟡 Unauthorized Middleware Redirect Dumps Logged-in Users on Public `/`

- **Location:** [`middleware.ts`](file:///c:/Users/user/Desktop/Projects%20AZM/Frontend/middleware.ts#L128-L132)
- **Observed Code:**
  ```typescript
  for (const [prefix, allowedTypes] of Object.entries(rolePermissions)) {
    if (path.startsWith(prefix) && !allowedTypes.includes(userType)) {
      return NextResponse.redirect(new URL("/", req.url)); // Redirect to home if unauthorized
    }
  }
  ```
- **Why It Is a Problem:**
  - If an authenticated **Junior** mistakenly clicks a link to an admin or contributor page, they are bounced to the public homepage (`/home`), not to their own dashboard (`/junior/dashboard`).
  - This creates UX disorientation; users assume their session was terminated or that they were logged out.
- **Recommended Fix:**
  - Redirect unauthorized users to their own role-based dashboard:
    ```typescript
    const dashboardMap: Record<number, string> = {
      1: "/admin/paths",
      2: "/junior/dashboard",
      3: "/contributor/dashboard",
      4: "/project-manager/paths",
    };
    return NextResponse.redirect(
      new URL(dashboardMap[userType] || "/", req.url)
    );
    ```

---

### 5. 🟡 Unsubscribed Contributor Triggers 404 on Current Subscription

- **Location:** [`app/(pages)/(loged-in)/contributor/server/getCurrentSubscription.ts`](file:///c:/Users/user/Desktop/Projects%20AZM/Frontend/app/%28pages%29/%28loged-in%29/contributor/server/getCurrentSubscription.ts#L5-L12)
- **Observed Behavior:**
  - When a newly registered Contributor who has not yet chosen a plan views their subscription, the backend responds with `HTTP 404 NOT_FOUND: EntityNotFound`.
- **Why It Is a Problem:**
  - If the frontend query does not specify `graceful404: true` or handle 404 as `null`, TanStack Query marks the query as failed (`error` state), potentially triggering uncaught error boundaries.
- **Recommended Fix:**
  - In `getCurrentSubscription.ts`, pass `graceful404: true` to `customFetch`:
    ```typescript
    export async function getCurrentSubscription() {
      return customFetch("/api/Enabler-package/current-subscription", {
        method: "get",
        graceful404: true,
      });
    }
    ```

---

### 6. 🟡 OTP Verification Email Stored in Client Cookies

- **Location:**
  - [`app/(pages)/auth/server/signUp.ts`](file:///c:/Users/user/Desktop/Projects%20AZM/Frontend/app/%28pages%29/auth/server/signUp.ts#L81-L86)
  - [`app/(pages)/auth/server/verifyOtp.ts`](file:///c:/Users/user/Desktop/Projects%20AZM/Frontend/app/%28pages%29/auth/server/verifyOtp.ts#L14-L18)
- **Observed Code:**

  ```typescript
  // signUp.ts
  cookieStore.set("signup_email", email, { httpOnly: true, secure: true, ... });

  // verifyOtp.ts
  const email = cookieStore.get("signup_email")?.value;
  if (!email) return { success: false, error: "Email not found, please sign up again" };
  ```

- **Why It Is a Problem:**
  - If the user registers on one device/browser window, or if cookies are restricted or cleared before the OTP is entered, verification fails immediately with _"Email not found, please sign up again"_.
- **Recommended Fix:**
  - Pass the email as an encoded query parameter or hidden form field to the OTP page (`/auth/verify-otp?email=...`), using the cookie as a secondary fallback.

---

### 7. 🟢 Missing Bilingual Fallbacks for Arabic (`nameAr: null`)

- **Location:** Entity models (`LearningPath`, `Challenge`)
- **Observed Behavior:**
  - Several backend records (including seed records and newly created test entities) contain `nameAr: null`.
- **Recommended Fix:**
  - In cards and headings, use an explicit fallback:
    ```typescript
    const title = language === "ar" ? item.nameAr || item.nameEn : item.nameEn;
    ```

---

### 8. 🟢 Enrolled Path Deletion Safeguard

- **Location:** `/admin/paths` delete mutation
- **Observed Behavior:**
  - Learning paths can be deleted by Admin even when `juniors > 0` (e.g., active path 1 has 1 enrolled junior).
- **Recommended Fix:**
  - The frontend should prompt with a high-risk confirmation modal if `juniorsCount > 0`, informing the admin that enrolled juniors will lose access to active missions.
