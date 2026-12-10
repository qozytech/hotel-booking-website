# Haven House — Hotel Booking Website

Responsive React + Vite hotel booking frontend.

## Run locally
```bash
npm install
npm run dev
```

## Connect the shared booking database
1. Create a **new Supabase project for this hotel** (do not reuse another app's project).
2. Open Supabase → SQL Editor and run the complete `supabase/schema.sql` file.
3. In Supabase → Project Settings → API, copy the Project URL and the publishable/anon key.
4. Add these Vercel environment variables to the `hotel-booking-website` project:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Redeploy the project.

The SQL creates rooms, guest booking requests, admin access control, and a database constraint that rejects overlapping active reservations for the same room. Never put a Supabase service-role key in a frontend environment variable.

## Admin setup
After creating the first hotel-owner account in Supabase Authentication, add that user's UUID to `public.hotel_admins` using the SQL Editor:
```sql
insert into public.hotel_admins (user_id)
values ('PASTE_AUTH_USER_UUID_HERE');
```
Only users listed in `hotel_admins` can manage room inventory and view/manage guest bookings.

## Current status and important limitation
The existing public page still uses local demo booking storage until Supabase credentials are configured and the frontend booking/admin screens are wired to this backend. Do not accept real reservations until that final connection is complete and tested. The hotel name, contact details, location, room inventory, prices, and photos are placeholders. No payment provider is configured.
