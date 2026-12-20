# Firebase enquiry setup

The public Contact and Start a Project forms write documents to the Firestore
`enquiries` collection using the Firebase Web SDK. The browser can create a
validated enquiry but cannot read, list, update or delete enquiries.

## 1. Create the Firebase project

1. Create a Firebase project in the Firebase console.
2. Create a Cloud Firestore database in production mode. Choose the database
   location carefully; Firestore does not let you change its location later.
3. Register a Web app in the Firebase project.
4. Copy the Web app configuration values into a local `.env.local` file using
   the variable names in `.env.example`.

The Firebase Web configuration is public client configuration, not a service
account credential. Never put a service-account JSON file or private key in a
`NEXT_PUBLIC_*` variable or commit it to Git.

## 2. Configure local environment

Copy `.env.example` to `.env.local` and fill in:

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

Restart the Next.js development server after changing environment variables.

## 3. Deploy Firestore security rules

Install or use the Firebase CLI, sign in, select the project, then deploy only
the rules:

```bash
npx firebase-tools login
npx firebase-tools use YOUR_FIREBASE_PROJECT_ID
npx firebase-tools deploy --only firestore:rules
```

Review `firestore.rules` before deployment. It allows public creation of
strictly shaped Contact and Project enquiry documents only. Public read, update
and delete access is denied, including access to all other collections.

Admin dashboard access must be implemented separately using Firebase
Authentication and server-verified authorization. Do not loosen public rules
to make an admin screen work.

## 4. Install dependencies and verify

After checking out the feature branch:

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm dev
```

The install command updates `pnpm-lock.yaml` for the Firebase SDK dependency.
Commit the updated lockfile with the feature before merging.

Submit one test Contact message and one test Project enquiry. Confirm each
appears in Firebase Console > Firestore Database > `enquiries`, with
`status: "new"`, `source: "website"`, a server timestamp and a reference.

## Security and rollout notes

- The browser SDK and Firebase Web config are used intentionally; no
  privileged service-account credential is exposed to the browser.
- Firestore rules validate the document shape and prevent public reads or
  edits. Rules are not a spam or rate-limiting system.
- Before public launch, add Firebase App Check and/or Cloudflare Turnstile
  verification with server-side validation and abuse monitoring.
- Do not add dashboard reads until admin authentication and authorization are
  implemented and tested.
