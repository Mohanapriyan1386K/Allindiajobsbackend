# All India Jobs Backend Implementation Plan

## Purpose and scope

This file converts the supplied All India Jobs Backend FRD (version 1.0, 21 December 2026) into an implementation checklist for this repository. The FRD is the source of product requirements; this plan records implementation choices where the starter repository is empty.

The backend provides a versioned JSON REST API for the React Native client and web admin panel. It includes Firebase-authenticated user profiles, public job and company discovery, admin CRUD and publishing workflows, categories, dashboard summaries, audit history, per-user saved jobs, and Razorpay-backed premium entitlements. Push notifications, employer self-service, and scraping remain deferred.

## Repository decisions

- Keep the repository's existing CommonJS JavaScript setup; the starter has no TypeScript configuration or application code. Modules are split by configuration, middleware, models, services, controllers, and routes.
- Keep `Server.js` as the process entry point. `App.js` builds the Express application for reuse.
- Use Mongoose models and MongoDB indexes. Validate request data in shared middleware/helpers without trusting client-supplied MongoDB query operators.
- Verify Firebase ID tokens with Firebase Admin SDK. Admin roles are stored only on server-managed user records; a Google sign-in never grants admin access.
- Firebase and MongoDB credentials are environment-provided. No secrets belong in source control.
- Premium company-directory access is controlled by a server-side entitlement granted only after payment verification. The mobile app receives the Razorpay key ID from an authenticated server-created order; the key secret stays on the backend.

## Suggested structure

```text
Server.js
App.js
src/
  config/       environment, database, Firebase Admin
  controller/   HTTP request handlers
  Middleware/   auth, role checks, validation, errors, rate limits
  models/       Mongoose schemas and indexes
  routers/      versioned route declarations
  service/      business rules and audit logging
  utils/        response, pagination, validation helpers
```

The existing folder names are retained to avoid gratuitous churn. New modules should use consistent lowercase filenames.

## Delivery checklist

1. Project setup, environment validation, MongoDB connection, security middleware, `/api/v1/health`.
2. Firebase token verification, user sync/profile endpoints, server-controlled RBAC, account deletion.
3. Company and category models, public search, admin management and audit events.
4. Job models, admin lifecycle, public search/filter/pagination, saved jobs.
5. Dashboard, user/audit administration, per-user saved-job sync, premium payment verification, and API setup documentation.

## MVP API map

| Area | Routes |
| --- | --- |
| Health | `GET /api/v1/health` |
| Authentication/profile | `POST /api/v1/auth/sync`, `GET/PATCH/DELETE /api/v1/users/me` |
| Jobs | `GET /api/v1/jobs`, `GET /api/v1/jobs/:id` |
| Companies | `GET /api/v1/companies`, `GET /api/v1/companies/:id` |
| Categories | `GET /api/v1/categories` |
| Saved jobs | `GET /api/v1/users/me/saved-jobs`, `PUT/DELETE /api/v1/users/me/saved-jobs/:jobId` |
| Admin jobs | `GET/POST /api/v1/admin/jobs`, `PATCH /api/v1/admin/jobs/:id`, `PATCH /api/v1/admin/jobs/:id/status`, `DELETE /api/v1/admin/jobs/:id` |
| Admin companies | `GET/POST /api/v1/admin/companies`, `PATCH /api/v1/admin/companies/:id`, `PATCH /api/v1/admin/companies/:id/status`, `DELETE /api/v1/admin/companies/:id` |
| Admin taxonomy | `GET/POST /api/v1/admin/categories`, `PATCH/DELETE /api/v1/admin/categories/:id` |
| Admin operations | dashboard, user search/status, role assignment by super admin, audit log search |

List endpoints use bounded `page` and `limit`, stable sorting, and `{ success, message, data, pagination }`. Public job listings include published, non-archived, non-expired jobs only. Company career URLs expose verification status and the last verification time.

## Data and access rules

- Users are keyed by unique Firebase UID. Client profile updates cannot alter `role`, `status`, Firebase identity, or timestamps.
- Companies and jobs have draft/published/archived lifecycle states; deletes are soft deletes. Admin writes include an actor and before/after audit summary.
- Categories are typed (job category or company industry), slugged, sortable, and deactivated rather than deleted while referenced.
- Saved jobs have a unique user/job pair to prevent duplicates.
- Audit logs are append-only through the application API. Only super admins can read them.
- Payment records and premium entitlements are stored server-side; only verified captured orders grant access.

## Configuration and deployment inputs

Provide `.env.example` with `PORT`, `NODE_ENV`, `MONGODB_URI`, Firebase project/service-account configuration, allowed CORS origins, and rate-limit settings. Production must use HTTPS, managed secrets, backups, restore checks, monitoring, and approved web origins. A Firebase project and MongoDB deployment are external prerequisites and cannot be fabricated by repository code.

## Acceptance checklist

- Health reports process and database readiness.
- Invalid/expired Firebase tokens receive 401; blocked/deleted accounts are denied.
- A valid Firebase user sync creates/updates only the matching UID profile.
- Ordinary users cannot access admin endpoints; admin roles are assigned out of band.
- Admin-created published jobs and companies appear in public paginated APIs.
- Job/company filters, career URL verification metadata, and stable pagination work.
- Admin mutations create audit records.
- Input errors return field-level 400 responses; unexpected errors do not expose stack traces.
