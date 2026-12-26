# All India Jobs Backend

REST API for the All India Jobs mobile app and admin panel. Razorpay one-time premium company-directory access is supported; Firebase Cloud Messaging, employer self-service, and automated scraping are not enabled.

## Requirements

- Node.js LTS
- MongoDB
- Firebase project with Google sign-in enabled and a service account for server-side token verification

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `MONGODB_URI`, Firebase Admin credentials, and the admin bootstrap values.
3. Run `npm run seed:categories` once to create the initial job categories and company industries.
4. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters), `ADMIN_NAME`, and a random `ADMIN_AUTH_SECRET` (32+ characters) in `.env`. On first server start, the backend automatically creates the initial super admin if the admin collection is empty. `npm run seed:admin` is also available for manual setup.
5. Run `npm run dev` during development or `npm start` to start the API.

The API listens on port 4000 by default. Health is available at `GET /api/v1/health`; on Vercel, the deployment root (`/`) rewrites to this health endpoint.

## Firebase configuration

The mobile app signs in with Google using Firebase Authentication, then sends its Firebase ID token as `Authorization: Bearer <token>`. For local development, either set `GOOGLE_APPLICATION_CREDENTIALS` to a Firebase Admin service-account JSON file outside this repository, or set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. Escaped `\n` sequences in the private key are converted to line breaks at startup. The Android `google-services.json` is not a service-account credential. Do not commit service-account files or secrets.

`POST /api/v1/auth/sync` verifies the token and creates or refreshes a mobile-user profile. Admin login is separate at `POST /api/v1/admin/auth/login`; admin passwords use scrypt hashes and signed eight-hour sessions. Only a super admin can create or manage admin accounts. Ordinary Google sign-in always creates a `user` role.

## Company logos and job images

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the backend `.env`. The admin panel requests a short-lived upload signature from `POST /api/v1/admin/media/signature`, then sends the selected image directly to Cloudinary. Keep the API secret on the backend only. Company logo URLs are saved in `logoUrl`; optional job image URLs are saved in `imageUrl`.

## Banners

Admins can create, edit, publish, archive, and delete banners with a name, Cloudinary image, description, sort order, and optional tap destination URL. Published banners are returned by both `GET /api/v1/banners` and the `banners` field in `GET /api/v1/home`; draft, archived, and deleted banners are omitted. Banner image upload signatures use `resourceType: "banner-image"` and the `all-india-jobs/banners` Cloudinary folder.

## Premium company directory payments

Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in the backend `.env`; the secret values are never sent to the app. In the Razorpay dashboard, register `POST /api/v1/webhooks/razorpay` and subscribe to `payment.captured` and `payment.failed`. The admin panel's Premium offer screen lets a super admin set the one-time INR price and pause new purchases. Successful capture grants lifetime access to that user's company directory.

The mobile app calls `GET /api/v1/premium/offer`, creates a server-priced order with `POST /api/v1/premium/orders`, opens Razorpay Checkout using the returned `keyId`, `orderId`, `amount`, and `currency`, then submits the Checkout response to `POST /api/v1/premium/verify`. The app never contains the Razorpay key secret and does not hardcode a key ID. Firebase bearer authentication is required. `GET /api/v1/premium/me` reports access. `GET /api/v1/companies` and `GET /api/v1/companies/:id` require an active entitlement. The payment ledger is available at `GET /api/v1/admin/payments`; it is read-only in the admin panel.

## API conventions

- Base path: `/api/v1`
- JSON response: `{ "success": true, "message": "...", "data": ..., "pagination": ... }`
- List query: `page` (default 1) and `limit` (default 20, maximum 100)
- Job list filters: `q`, `categoryId`, `location`, `experienceMin`, `workMode`, `employmentType`, `companyId`
- Company list filters: `q`, `industryId`, `country`, `featured`, `sort=name`
- Public APIs return published records. Job reads hide jobs whose deadline has passed.
- Admin routes accept either a separately authenticated admin account or a synchronized Firebase user with a server-assigned admin role. Audit-log reads require `super_admin`.
- A super admin can grant or remove admin roles with `PATCH /api/v1/admin/users/:id/role` and `{ "role": "admin" }` (or `user` / `super_admin`).

Full route catalogue and implementation assumptions are in [FRD_IMPLEMENTATION.md](./FRD_IMPLEMENTATION.md).

## Security and launch operations

Set `NODE_ENV=production`, terminate TLS at the hosting/load-balancer layer, use managed secret storage, and configure MongoDB backups, restore checks, monitoring, and error reporting. CORS allows all origins without credentialed cookies; protected endpoints still require bearer tokens. Do not log bearer tokens. Admin roles are not granted by this API.

This repository does not create Firebase or MongoDB infrastructure. Those environments, credentials, app registrations, privacy policy, terms, and operational verification practices must be set up before production release.
