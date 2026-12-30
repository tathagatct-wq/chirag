# Urban Mobile | Karol Bagh
Local development storefront. React, Express and MySQL/MariaDB. Node 22.17+, npm. The parent Express app is independent and can remain on 3000.

## Run from this folder
Start MySQL in XAMPP. Create mobile_ecommerce if it does not exist. Run npm ci. Copy .env.example to .env if missing and edit your local credentials. The sample assumes local XAMPP defaults. Use a dedicated DB user with CREATE, SELECT, INSERT, UPDATE on that database for normal use. Run npm start. Each start rebuilds React. Open http://127.0.0.1:3100 and http://127.0.0.1:3100/#admin. View your generated local password with cat .private/admin-key from another terminal in this folder. Keep it private. Override with ADMIN_PASSWORD in .env and restart to change. Never commit .env, .private or uploads.
 
First launch initializes urban_shop_v1 and urban_customers_v1 and seeds 16 sample items once. Existing parent app tables are untouched. Orders and catalog are stored together in one transactional InnoDB row designed for small local runs. Uploaded images are stored in public/uploads. Back up both DB and images. DEMO=1 npm start uses separate disposable local JSON data instead. Stop with Ctrl+C. Do not use demo mode for real orders.

## Verify
Add an accessory to the bag, check out with test details and save the ID. Track with that ID and phone number. In admin, change status, refresh tracking. Cancelling restores inventory for existing products. Add a product with a JPG/PNG, edit and remove it. Refresh to check persistence.

## Before launch
Demo brand, photos, specs, INR prices and delivery (free at 999, otherwise 59) must be verified. Customer account required for COD checkout. Online payment is disabled in the checkout and rejected on the server. No payment gateway or shipping provider is connected. Local loopback server and memory sessions only. Before public hosting implement HTTPS, durable session storage, production auth, backups, normalized database tables, upload management, rate limits, privacy and returns policies and verify taxes and fulfilment. Review dependencies. Do not expose XAMPP publicly.

## Storefront update
On first startup of this version, the existing shop row gains an enquiry inbox, store settings and 10 catalog entries. No manual SQL import is needed. The one-time upgrade does not reset orders or re-add deleted items on subsequent restarts. Back up the database and public/uploads before upgrading.

- Admin → Store settings controls the public address, phone, email, hours and return text. Check the phone and timings from the recording, enter the full street address and email, and review all policies before use.
- Admin → Products controls stock, categories, pricing, images and the Top Selling Products checkbox. Eligible in-stock picks are sorted by units ordered, excluding cancelled orders. The starter selection is editorial until there are sales. The ten additional listings use the landscape catalog prices and an assumed five units each. Check actual stock and specifications. MRP starts equal to price on these listings. Set the actual MRP before adding discounts.
- Contact, product and chat enquiry forms send records to Admin → Enquiries. The dashboard refreshes every 30 seconds while open or via Refresh. Filter by status, use phone or email links to follow up and change status. The automated assistant uses local replies and product matching. Chat alone is not submitted. Enquiries do not trigger email or SMS. There is no external AI or live operator.
- Run node --test collection.test.js to verify the one-time upgrade on an isolated fixture.

## Customer accounts
After pulling, restart from urban with npm start. The app creates urban_customers_v1 automatically using the configured database. Existing guest orders remain trackable via order ID and phone. They are not attached to new accounts by matching a phone or email. Customer and admin logins replace the current session in that browser. Use separate browser profiles to test them simultaneously.

- The header account icon and checkout both offer sign-in or registration. Register with an email, an Indian mobile number, or both. A password of at least 10 characters is required. Passwords are stored as salted scrypt hashes. Verification is mandatory for new accounts. Old accounts can still sign in. Review any unverified legacy contact details before public use, since they can receive reset codes.
- Edit profile to change name or photo. Address book supports labelled delivery addresses, a default and an optional GPS pin. A typed delivery address, mobile number and PIN code are still required. Use current location requests browser permission on localhost or HTTPS. It does not call a geocoder. The Google Maps link sends the pin to Google when opened.
- Delivery details, including any selected pin, are copied into the order when placed. Removing an address from the account will not change previously placed orders. Include both tables in private backups. Sign-out clears the current browser's bag and saved items.
- Run node --test *.test.js for isolated demo tests. Tests do not connect to MySQL.

## Verification and password recovery

From the urban folder, choose one of these setups.

- **Local preview with test data** — Run `DEMO=1 OTP_PREVIEW=1 npm start`. Codes appear only in the terminal running the server. This uses separate local JSON files for orders, customers and products. The preview is disabled in production and when using MySQL. Avoid real customer data in demo mode.
- **XAMPP with real delivery** — Keep existing database and admin settings in `urban/.env`. Add the variables for one or both providers from `.env.example`. Set `RESEND_API_KEY` and `OTP_EMAIL_FROM` for email using a verified sender. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM` for SMS from a sender enabled for Indian recipients. Keep secrets on the server. Restart with `npm start`. Admin → Store settings → Customer verification reports which variables are present. Test receipt with a contact you control before relying on a provider. Without either provider, registration and password recovery stay unavailable.

Choose Sign up and request a code. Selecting both contacts requires a code for each. Enter the six digits in the same browser within five minutes. Resend is available after 60 seconds. Five failed attempts invalidate a code. Codes and limits are held in server memory and reset on restart. For multiple server instances use shared storage. Forgot password accepts one registered contact, verifies a new code and revokes existing customer sessions after the password changes.

In Admin → Products, enter ₹1,000 MRP and ₹700 sale price to preview 30% off and ₹300 saved. The discount is calculated from the two prices. Cash on delivery remains the only active payment method.
