# Haven House — Hotel Booking Website

A responsive hotel discovery and room-booking frontend built with React and Vite.

## Run locally
```bash
npm install
npm run dev
```

## Deploy
Import `qozytech/hotel-booking-website` into Vercel. Framework preset: Vite. Build command: `npm run build`; output directory: `dist`.

## Important: demo booking mode
The current version is a visual and interaction prototype. Room availability and reservation requests are stored in the visitor's browser only (localStorage), so they are **not shared across devices** and do not prevent two different visitors from booking the same room. Do not accept real reservations until a shared database, server-side availability checks, owner/admin access, and confirmation workflow have been connected.

The sample hotel name, room inventory, photos, and NGN prices are placeholders. Replace them with the hotel's real details before launch. No payment provider is configured.
