# Haven House Hotel

React + Vite hotel website connected to Firebase project `haven-house-hotel`.

## Live booking system

- Guests submit reservation requests on the public website.
- The `createBooking` Node.js 22 Firebase Cloud Function validates the stay, checks the requested room/date locks in a server-side Firestore transaction, then saves the booking and creates its 30-minute temporary holds together.
- Simultaneous requests for an already-held room/date are rejected by the server, preventing overlapping reservations.
- The public website reads only room/date availability lock documents. It cannot read guest booking records.
- Staff sign in at `/admin`. The dashboard receives new bookings through a real-time Firestore listener and can confirm, mark paid, or cancel reservations.
- `updateBookingStatus` checks the signed-in user against the administrator collection before changing a reservation. Confirmed and paid room dates stay locked; cancellation releases the matching locks.
- Pending holds expire after 30 minutes. If a hold expires or is replaced, the old booking cannot later be confirmed.

## Firebase setup still required

1. Firebase project: `haven-house-hotel`.
2. In **Authentication → Sign-in method**, enable Email/Password.
3. Create the default **Cloud Firestore** database.
4. Replace `OWNER_EMAIL_REPLACE_BEFORE_DEPLOY` in `firestore.rules` with the hotel's actual owner email. That email must be verified in Firebase Authentication.
5. Set the GitHub Actions variable `VITE_HOTEL_ADMIN_EMAIL` to the exact same email. Also set `VITE_HOTEL_WHATSAPP_NUMBER` if guests should be able to continue the saved request with the hotel on WhatsApp.
6. Publish the Firestore rules from `firestore.rules` (the included workflow can deploy them).
7. Upgrade the Firebase project to the **Blaze** plan to deploy Cloud Functions. Functions cannot be deployed on the Spark plan. Set a billing budget alert before enabling billing.
8. Add the GitHub Actions secret `FIREBASE_SERVICE_ACCOUNT_HAVEN_HOUSE_HOTEL`. Firebase's `firebase init hosting:github` flow can create the deployment service account and add its key as a repository secret. Ensure that service account has permission to deploy Hosting, Firestore rules and Cloud Functions.
9. Push to `main`. The workflow builds the app and deploys Hosting, Firestore rules and Functions.

The first administrator must create an account at `/admin`, verify the email address, and sign in. The Firestore rules allow only the one verified owner email to create its own administrator record. Do not change this to public administrator sign-up.

## Before accepting real guests

The room list, room types, maximum guests, rates, hotel photographs, address, and contacts in the frontend and Cloud Function are starter details. Replace them with Haven House Hotel's real inventory and prices in both places before opening bookings publicly. The system records bookings and lets staff manage them; it does not collect card payments. Staff must verify payment separately before marking an item paid.

Enable Firebase App Check with an appropriate web provider before promoting the public booking page to help reduce automated abuse. Never publish permissive Firestore rules that expose the `bookings` collection.
