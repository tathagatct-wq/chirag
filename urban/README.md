# Urban Mobile | Karol Bagh
Local development storefront. React, Express and MySQL/MariaDB. Node 22.17+, npm. The parent Express app is independent and can remain on 3000.

## Run from this folder
Start MySQL in XAMPP. Create mobile_ecommerce if it does not exist. Run npm ci. Copy .env.example to .env if missing and edit your local credentials. The sample assumes local XAMPP defaults. Use a dedicated DB user with CREATE, SELECT, INSERT, UPDATE on that database for normal use. Run npm start. Each start rebuilds React. Open http://127.0.0.1:3100 and http://127.0.0.1:3100/#admin. View your generated local password with cat .private/admin-key from another terminal in this folder. Keep it private. Override with ADMIN_PASSWORD in .env and restart to change. Never commit .env, .private or uploads.
 
First launch initializes only urban_shop_v1 and seeds 16 sample items once. Existing parent app tables are untouched. Orders and catalog are stored together in one transactional InnoDB row designed for small local runs. Uploaded images are stored in public/uploads. Back up both DB and images. DEMO=1 npm start uses separate disposable local JSON data instead. Stop with Ctrl+C. Do not use demo mode for real orders.

## Verify
Add an accessory to the bag, check out with test details and save the ID. Track with that ID and phone number. In admin, change status, refresh tracking. Cancelling restores inventory for existing products. Add a product with a JPG/PNG, edit and remove it. Refresh to check persistence.

## Before launch
Demo brand, photos, specs, INR prices and delivery (free at 999, otherwise 59) must be verified. Guest COD only. No payment, shipping provider, SMS or email integration. Local loopback server and memory sessions only. Before public hosting implement HTTPS, durable session storage, production auth, backups, normalized database tables, upload management, rate limits, privacy and returns policies and verify taxes and fulfilment. Review dependencies. Do not expose XAMPP publicly.

## Storefront update
On first startup of this version, the existing shop row gains an enquiry inbox, store settings and 10 catalog entries. No manual SQL import is needed. The one-time upgrade does not reset orders or re-add deleted items on subsequent restarts. Back up the database and public/uploads before upgrading.

- Admin → Store settings controls the public address, phone, email, hours and return text. Check the phone and timings from the recording, enter the full street address and email, and review all policies before use.
- Admin → Products controls stock, categories, pricing, images and the Top Selling Products checkbox. Eligible in-stock picks are sorted by units ordered, excluding cancelled orders. The starter selection is editorial until there are sales. The ten additional listings use the landscape catalog prices and an assumed five units each. Check actual stock and specifications. MRP starts equal to price on these listings. Set the actual MRP before adding discounts.
- Contact, product and chat enquiry forms send records to Admin → Enquiries. The dashboard refreshes every 30 seconds while open or via Refresh. Filter by status, use phone or email links to follow up and change status. The automated assistant uses local replies and product matching. Chat alone is not submitted. No external AI, live operator, outgoing notifications or email delivery is configured.
- Run node --test collection.test.js to verify the one-time upgrade on an isolated fixture.
