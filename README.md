# Haven House — Hotel Booking Website

Responsive React + Vite hotel booking frontend. Firebase is the selected backend.

## Firebase setup
1. Create a **new Firebase project for this hotel** at https://console.firebase.google.com/ . Do not reuse the Chattora project.
2. Add a Web App in Project settings and copy its Firebase config.
3. Enable **Authentication** (Email/Password) and create a Firestore database.
4. Add the six `VITE_FIREBASE_*` values from `.env.example` to the Vercel project environment variables.
5. Redeploy after adding the variables.

Firebase initialization is in `src/lib/firebase.js`. Never put Firebase Admin SDK service-account credentials in frontend environment variables.

## Booking safety
Do not accept real reservations yet. The current public booking interface remains a prototype; it still needs Firestore booking integration, server-enforced date-overlap checks (Cloud Functions or another trusted server), admin-only booking access, and end-to-end tests. Do not expose guest booking records publicly through Firestore rules.

## Owner setup
Once the Firebase project exists, the hotel owner can create an admin sign-in. Admin permissions must be enforced with trusted server-side claims or rules, not by hiding admin buttons in the browser.

The hotel name, contact details, location, room inventory, prices, and photos are placeholders. No payment provider is configured.
