# Haven House Hotel

A React + Vite hotel website connected to Firebase project **haven-house-hotel**.

## Real reservation flow

- Guests submit their details and reservation dates on the website.
- Firestore stores the booking request, with a 30-minute temporary hold.
- A Firestore transaction creates one lock per room-night. Concurrent requests for the same room and dates conflict instead of double-booking.
- Availability is read from the shared Firestore lock documents, not browser storage.
- Staff open `/admin`, sign in with the hotel's verified owner email, and see booking changes live.
- Staff can confirm, mark paid, or cancel a reservation. Cancelling releases its room-night locks. Confirmed and paid reservations remain locked.
- Guest records are readable only by an administrator. Public visitors can read availability lock documents only.

## Required Firebase project setup

1. Firebase project: `haven-house-hotel`.
2. In **Authentication → Sign-in method**, enable Email/Password.
3. Create the default **Cloud Firestore** database.
4. Replace `OWNER_EMAIL_REPLACE_BEFORE_DEPLOY` in `firestore.rules` and `src/Admin.jsx` with the hotel's real owner email address. Use the same email in the GitHub build variable `VITE_HOTEL_ADMIN_EMAIL`.
5. In Firebase Console → Firestore → Rules, publish `firestore.rules` (or deploy it using the included Firebase workflow).
6. Create the GitHub Actions repository secret `FIREBASE_SERVICE_ACCOUNT_HAVEN_HOUSE_HOTEL`. The Firebase CLI command `firebase init hosting:github` can configure the deploy service account and repository secret.
7. Set the GitHub Actions variable `VITE_HOTEL_ADMIN_EMAIL` to that same owner email. Add `VITE_HOTEL_WHATSAPP_NUMBER` as a variable only if the hotel wants guests to continue the saved booking conversation in WhatsApp.
8. Push to `main`. The included workflow builds the site and deploys Hosting plus Firestore rules.

The first administrator must create an account at `/admin`, verify the email address, and sign in. The Firestore rules allow only the one verified owner email to create its own administrator record. Do not change this to a public sign-up rule.

## Important

- Current room names, rates, photos, capacity, and contact details are starter information. Replace them with the hotel's actual inventory and contact details before accepting customer bookings.
- The booking flow stores reservation requests and manages room holds; it does **not** collect card payments. The hotel must independently verify payment before marking a reservation paid.
- Pending holds expire after 30 minutes. A guest may make a new request after an expired hold is overwritten by a new booking.
- Firestore rules are security-critical. Do not publish permissive rules that allow public reads of the `bookings` collection.
- Enable Firebase App Check and configure a suitable provider before public advertising to reduce automated abuse.
