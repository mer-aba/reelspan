# Reel Span admin authentication

## Security model
- Firebase Authentication Email/Password is the identity provider. Public registration is not exposed.
- A server-only Firebase Admin SDK verifies Firebase ID tokens and issues a five-day HTTP-only session cookie.
- Admin workspace routes verify the cookie on the server and redirect unauthorised visitors to /admin/sign-in.
- Every session must contain server-assigned custom claims: active: true and a recognised role.
- Browsers cannot assign their own roles or custom claims.
- Firestore rules continue to deny direct client access to private admin collections. Admin data access must use server endpoints/actions that verify the session and enforce role permissions.

## Setup
1. Firebase Console > Authentication > Sign-in method: enable Email/Password.
2. Create the first owner account under Authentication > Users. Do not enable public sign-up.
3. Verify the owner's email.
4. Create/download a Firebase service account credential. Keep it private.
5. Set FIREBASE_SERVICE_ACCOUNT_JSON in local .env.local and production hosting environment. Never prefix it with NEXT_PUBLIC_, commit it, or share it in chat.
6. Copy the owner's Firebase Auth UID. Keep the downloaded service-account JSON outside the repository (for example, under ~/.config/reelspan/ with file permissions 600). In a secure terminal, load it and set ADMIN_USER_UID and ADMIN_USER_ROLE=owner, then run pnpm admin:set-claims. The script does not automatically read .env.local.
7. The provisioning script assigns active:true and the selected role, then revokes existing refresh tokens. Sign in again to receive a fresh ID token and session.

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

## Roles
Allowed roles: owner, administrator, sales, project_manager, content_editor, finance. Team users are created by an authorised operator in Firebase Authentication, email-verified, then assigned claims from a trusted environment. Never expose role assignment through a public API. Set ADMIN_USER_ACTIVE=false when running the provisioning script to suspend access; it revokes refresh tokens so existing sessions are rejected. Re-enable with ADMIN_USER_ACTIVE=true.

## Initial module permissions

| Role | Allowed modules |
|---|---|
| Owner | All modules |
| Administrator | All modules |
| Sales | Enquiries, clients, quotations |
| Project Manager | Clients, projects, tasks |
| Content Editor | Insights |
| Finance | Clients, quotations, invoices & receipts |

The overview is available to all active team roles. Module permissions are checked in the server-rendered route, and the sidebar is filtered for usability. These permissions must also be enforced independently in every future server API/action because Firebase Admin SDK operations bypass Firestore Security Rules.

## Production hardening
- Enable MFA for privileged accounts where available.
- Add rate limiting to login/session endpoints at the edge/hosting layer.
- Add App Check and abuse monitoring to public enquiry submission.
- Configure account recovery and password-reset procedures.
- Add server-side role checks to every data endpoint/action, not only page layouts.
- Add audit events for sign-ins, invitations, role changes, and sensitive operations.
- Test unauthorised, inactive, expired, revoked, and per-role access.
