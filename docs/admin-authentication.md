# Reel Span admin authentication and team provisioning

## Security model
- Firebase Authentication Email/Password is the identity provider. Public registration is not exposed.
- A server-only Firebase Admin SDK verifies Firebase ID tokens and issues a five-day HTTP-only session cookie.
- Admin workspace routes verify the cookie on the server and redirect unauthorised visitors to /admin/sign-in.
- Every session must contain server-assigned custom claims: `active: true` and a recognised role.
- Only verified `@reelspandigital.ltd` addresses are accepted.
- Browsers cannot assign their own roles or custom claims.
- Firestore rules deny direct client access to private admin collections. Trusted Admin SDK provisioning writes admin profiles; future admin data endpoints must verify the session and enforce role permissions.

## Approved team accounts

| Email | Role | Access |
|---|---|---|
| mer@reelspandigital.ltd | owner | All modules |
| management@reelspandigital.ltd | administrator | All modules |
| sales@reelspandigital.ltd | sales | Enquiries, clients, quotations |
| info@reelspandigital.ltd | enquiries | Enquiries and clients |
| legal@reelspandigital.ltd | No admin role | Mailbox only |

The provisioning script deliberately restricts each role to its approved email address. The legal mailbox is not provisioned for dashboard access.

## One-time Firebase setup
1. In Firebase Console, select project `reelspanltd`.
2. Open Authentication > Sign-in method and enable Email/Password.
3. Do not enable public account creation in the website. Only an authorised operator should create the four approved users in Authentication > Users.
4. Create these users using their company email addresses. Set a temporary password for each account using a secure method, or create them through the Firebase Console and use the password-reset flow to let each mailbox owner set a private password.
5. Send/complete email verification for each account. The provisioning script refuses to activate an unverified user.
6. For each account, copy its Firebase Authentication UID. Do not use its email as the UID.

## Provision each account
Keep the Firebase service-account JSON outside the repository (for example, `~/.config/reelspan/firebase-admin.json`) and restrict file permissions to the current user (`chmod 600`). Never commit it, put it in a `NEXT_PUBLIC_*` variable, or share it in chat.

In the WSL terminal, load the service account once:

```bash
export FIREBASE_SERVICE_ACCOUNT_JSON="$(cat ~/.config/reelspan/firebase-admin.json)"
```

Then run one command per Firebase Authentication UID:

```bash
ADMIN_USER_UID="UID_FOR_MER" ADMIN_USER_ROLE="owner" pnpm admin:set-claims
ADMIN_USER_UID="UID_FOR_MANAGEMENT" ADMIN_USER_ROLE="administrator" pnpm admin:set-claims
ADMIN_USER_UID="UID_FOR_SALES" ADMIN_USER_ROLE="sales" pnpm admin:set-claims
ADMIN_USER_UID="UID_FOR_INFO" ADMIN_USER_ROLE="enquiries" pnpm admin:set-claims
```

Replace each UID placeholder with the actual UID copied from Firebase Authentication. Do not run the commands with the placeholders.

The script:
- Checks the service-account project matches the app's Firebase project when the public project ID is configured.
- Checks the UID belongs to the exact email approved for the requested role.
- Requires email verification before activation.
- Sets Firebase custom claims `role` and `active`.
- Creates/updates `adminUsers/{uid}` in Firestore with the account profile and role.
- Revokes refresh tokens so the user must sign in again.

When finished, clear the service-account environment variable:

```bash
unset FIREBASE_SERVICE_ACCOUNT_JSON
```

## Branded email-verification experience

The admin app uses one shared Firebase account-action handler at `/admin/account-action`. Firebase appends action parameters such as `mode`, `oobCode`, `apiKey`, `continueUrl`, and `lang`. The handler supports:
- `verifyEmail`: checks the one-time code and only applies it after the user clicks the confirmation button.
- `resetPassword`: validates the code, collects a new password, and completes the reset with Firebase.
- `recoverEmail`: lets the account owner explicitly revert an unauthorised email-address change.
- `verifyAndChangeEmail`: confirms a requested new email address where Firebase issues this action operation.

The separate `/admin/security/mfa-notification` page provides branded security guidance for people who receive a multi-factor enrolment notification. Firebase's built-in MFA enrolment email is a notification rather than an action-code workflow; it does not have a corresponding `mode` for the custom action handler.

For local development:
1. In Firebase Console, open Authentication > Settings > Authorized domains and confirm `localhost` is present.
2. Open Authentication > Templates.
3. Edit each action email template (Email address verification, Password reset, and Email address change), choose **Customize action URL**, and set it to `http://localhost:3000/admin/account-action`. Firebase documents that the custom action URL is shared across the project's account-management email templates.
4. Under **Customize domain**, retain the verified Reel Span custom sender domain already configured in Firebase. Keep the sender name as `Reel Span Digital` and use the configured Firebase no-reply sender. No Zoho SMTP integration is required.
5. Save and test each action with a dedicated test account. Do not use an active production administrator account to test password resets or email changes.

Firebase's built-in email service supports sender name, From address/domain, reply-to, and subject customisation. With the built-in sender, only the password-reset message body is editable; the verification, email-change, and MFA notification bodies remain Firebase-managed. See the Firebase documentation for [custom account-management emails](https://firebase.google.com/docs/auth/customize-auth-emails) and [custom action handlers](https://firebase.google.com/docs/auth/custom-email-handler).

For a production deployment, replace the localhost action URL with the final HTTPS admin URL and ensure that domain is authorised in Firebase Authentication before sending production emails.

## Environment variables

Browser-safe Firebase config:
- NEXT_PUBLIC_FIREBASE_API_KEY
- NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
- NEXT_PUBLIC_FIREBASE_PROJECT_ID
- NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
- NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
- NEXT_PUBLIC_FIREBASE_APP_ID

Server-only:
- FIREBASE_SERVICE_ACCOUNT_JSON

## Roles and permissions

| Role | Allowed modules |
|---|---|
| Owner | All modules |
| Administrator | All modules |
| Sales | Enquiries, clients, quotations |
| Enquiries | Enquiries and clients |

Additional roles remain defined for future team expansion. The overview is available to all active team roles. Module permissions are checked in the server-rendered route and the sidebar is filtered for usability. Every future server API/action must independently verify the session and role because Firebase Admin SDK operations bypass Firestore Security Rules.

## Suspending an account
To deactivate an account, run the same command with its UID and role plus `ADMIN_USER_ACTIVE=false`. This sets the custom claim and Firestore profile inactive and revokes refresh tokens. To restore access, verify the email is still valid and run again with `ADMIN_USER_ACTIVE=true`.

## Production hardening
- Enable MFA for privileged accounts where available.
- Add rate limiting to login/session endpoints at the edge/hosting layer.
- Add App Check and abuse monitoring to public enquiry submission.
- Configure account recovery and password-reset procedures.
- Add server-side role checks to every data endpoint/action, not only page layouts.
- Add audit events for sign-ins, invitations, role changes, and sensitive operations.

## Enquiries management

The Enquiries workspace reads the latest 100 documents from the existing Firestore `enquiries` collection through the authenticated server API at `/api/admin/enquiries`. It supports search, status filtering, record details, and status updates. Public website submissions remain create-only under the Firestore client rules; administrative reads and updates use the Firebase Admin SDK and therefore require independent server-side session and role checks.

Supported workflow statuses:
- `new`
- `under_review`
- `awaiting_information`
- `preparing_quotation`
- `quotation_sent`
- `converted`
- `closed`

Each status change updates the enquiry's status, `updatedAt`, and `updatedBy` fields, and writes an `enquiry.status_changed` event to the private `adminActivity` collection in the same Firestore transaction. The Admin SDK bypasses Firestore Security Rules, so do not expose this collection through a public client query or add a public write rule for it.

The current inbox is intentionally limited to the latest 100 records. Pagination, internal notes, assignment, and richer activity views remain subsequent workflow increments. Confirmed enquiries can now be converted into client records from the enquiry detail page.

### Enquiry review and dashboard

- The enquiry inbox rows open a dedicated full-page record at `/admin/enquiries/[id]`; each row also displays a visible View details link.
- The detail page retrieves the individual document through the authenticated `/api/admin/enquiries/[id]` endpoint. It separates the original submission, contact information, processing instructions, recommended next action, current status, and record metadata.
- The dashboard's enquiry pipeline metrics and latest six submissions are loaded from `/api/admin/overview`. The metric counts are Firestore aggregation counts; recent records link directly to their detail pages.
- Website enquiry references are displayed in the same `RSD-ENQ-XXXXXXXX` format returned to the submitter, derived from the stored Firestore document ID.
- The dashboard currently reports enquiry metrics only. Other operational module totals remain unavailable until their corresponding data workflows are implemented.


## Client directory

The Clients workspace reads private client records from the Firestore `clients` collection through authenticated server APIs. It supports:
- A searchable directory with active, onboarding, and inactive status filters.
- Manual client creation with contact name, organisation, email, telephone, country, website, and internal notes.
- Individual client profiles with editable contact details, status management, contact actions, and source-enquiry linkage.
- Conversion of an enquiry into a client from its detail page. Conversion creates a client record, links it back to the enquiry, changes the enquiry status to `converted`, and records an activity event in one Firestore transaction.
- Duplicate email checks to reduce accidental duplicate client records.
- Audit events for client creation, profile updates, and enquiry conversion.

Client references currently use the stable `RSD-CLI-XXXXXXXX` format derived from the Firestore document ID. Project, quotation, invoice, and payment history will be linked as those modules become operational. All client endpoints independently verify the admin session and the caller's `clients` permission; public Firestore rules remain closed to the `clients` collection.
