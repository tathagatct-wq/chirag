# Urban Mobile | Karol Bagh
Local development storefront. React, Express and MySQL/MariaDB. Node 22.17+, npm. The parent Express app is independent and can remain on 3000.

## Run from this folder
Start MySQL in XAMPP. Create mobile_ecommerce if it does not exist. Run npm ci. Copy .env.example to .env if missing and edit your local credentials. The sample assumes local XAMPP defaults. Use a dedicated DB user with CREATE, SELECT, INSERT, UPDATE on that database for normal use. Run npm start. Each start rebuilds React. Open http://127.0.0.1:3100 and http://127.0.0.1:3100/#admin. View your generated local password with cat .private/admin-key from another terminal in this folder. Keep it private. Override with ADMIN_PASSWORD in .env and restart to change. Never commit .env, .private or uploads.
 
First launch initializes urban_shop_v1 and urban_customers_v1 and seeds 16 sample items once. Existing parent app tables are untouched. Orders and catalog are stored together in one transactional InnoDB row designed for small local runs. Uploaded images are stored in public/uploads. Back up both DB and images. DEMO=1 npm start uses separate disposable local JSON data instead. Stop with Ctrl+C. Do not use demo mode for real orders.

## Payment options and delivery

Back up the database and uploads, run `npm ci` in this folder, then restart with `npm start`. The existing shop record is upgraded on startup. No SQL import or new credentials are required. Existing COD orders keep their original terms.

### Payment rules

- The initial default is **Prepaid only**. Under **Admin → Store settings** or **Customers**, select **Prepaid + COD** to allow cash on delivery as well. Confirm the change. New and existing customers follow this default unless they have an individual rule.
- In **Customers** (**Users** on mobile), search by name, mobile or email. Choose **Prepaid only** or **Prepaid + COD** for one customer. The change saves immediately. Choose **Store default** to remove the exception. You can also open a profile from **Orders**.
- To enforce the same rule for everyone, choose the default first. If exceptions exist, use **Apply default to everyone** and confirm to clear them. Existing orders keep the payment method used at checkout.
- The server checks the signed-in account again when the order is placed. COD works without a UPI ID and places the order immediately. Collect the displayed amount in full before using **Confirm COD & delivery**. The store records the collection time.

### Fulfilment

1. Open **Admin → Store settings**. Set the shop’s merchant UPI ID and registered payee name. Confirm both with the bank. UPI is available only when both are saved. Set the opening time and Sunday availability separately from the hours displayed in the footer. Save the shop coordinates for delivery estimates.
2. In **Delivery**, add partners with their permission to show their work number. Edit profiles or mark them off duty to stop new assignments. Reassign or unassign any active deliveries before removing a partner.
3. A customer can claim ₹99 on the homepage, in My account or in the bag before their first confirmed order. The gift applies automatically once claimed and can be removed and redeemed again before paying. It covers up to ₹99 of merchandise. Shipping uses the original subtotal. One gift per account. An unpaid cancellation restores eligibility. A confirmed purchase ends eligibility even if later refunded.
4. The shop reserves stock for 30 minutes while the customer pays by UPI QR, app link or ID. My orders resumes checkout. After submission of a 12-digit UPI reference the reservation stays in **Payment review** until staff check it. Match the amount, reference and beneficiary against the actual bank credit. Only then use **Confirm bank credit** in Orders. Reject an invalid reference to release stock. If a payment arrives after expiry, reconcile it with the customer before any further payment. The app never checks a bank account or moves money on its own. For cancelled, paid orders send the refund externally before using **Mark refund sent**.
5. Under **Orders**, assign an available partner, open directions or set a delivery time, and choose **Share ETA**. With both pins, **Calculate ETA** uses the configured OSRM driving route. Without a routing server it shows an approximate straight-line distance and estimates driving time with a 1.35 distance multiplier and 20 km/h, minimum five minutes. With either pin missing, check directions and enter the time manually in IST. Estimates assume departure at scheduled dispatch or now if later. There is no live traffic or rider GPS tracking. Review the time before sharing.
6. By default, orders accepted between 9 am and 6 pm IST Monday to Saturday switch to **Shipped** 30 minutes after UPI confirmation or COD placement. Outside the window staff dispatch manually. **Pause** prevents automatic shipping and clears a previously shared arrival time. Resuming after the deadline makes the order due immediately. Automatic updates state that pickup is pending until staff confirm handover. Use **Return to packed** for a delay or **Mark delivered** on receipt. Scheduled changes are stored with each order and applied on restart, at reads and by a background check every 15 seconds.
7. Customers can follow current orders on the homepage, in My orders and via Track order using the ID and delivery phone. Active views refresh about every ten seconds. Partner contact details disappear when the order closes. Updates are in the website only.

For road estimates, set `OSRM_BASE_URL` in the server environment to the base URL of a trusted routing service covering your delivery area, then restart. It must support OSRM Route v1 with the driving profile. It receives both sets of coordinates only when staff request an estimate. Opening directions shares the pins or typed addresses with Google Maps. Review location consent and provider terms before using customer data.

## Verify
Add an accessory to the bag, check out with test details and save the ID. Track with that ID and phone number. In admin, change status, refresh tracking. Cancelling restores inventory for existing products. Add a product with a JPG/PNG, edit and remove it. Refresh to check persistence.

## Before launch
Demo brand, photos, specs, INR prices and delivery (free at 999, otherwise 59) must be verified. Customers must sign in to order. UPI requires a configured payee and UPI ID. COD can be enabled independently. Payment verification and refunds are manual. No payment gateway or shipping provider is connected. Local loopback server and memory sessions only. Before public hosting implement HTTPS, durable session storage, production auth, backups, normalized database tables, upload management, rate limits, privacy and returns policies and verify taxes and fulfilment. Review dependencies. Do not expose XAMPP publicly.

## Storefront update
On first startup of this version, the existing shop row gains an enquiry inbox, store settings and 10 catalog entries. No manual SQL import is needed. The one-time upgrade does not reset orders or re-add deleted items on subsequent restarts. Back up the database and public/uploads before upgrading.

- Admin → Store settings controls the public address, phone, email, hours and return text. Check the phone and timings from the recording, enter the full street address and email, and review all policies before use.
- Admin → Products controls stock, categories, pricing, images and the Top Selling Products checkbox. Eligible in-stock picks are sorted by units ordered, excluding unpaid and cancelled orders. The starter selection is editorial until there are sales. The ten additional listings use the landscape catalog prices and an assumed five units each. Check actual stock and specifications. MRP starts equal to price on these listings. Set the actual MRP before adding discounts.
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
- **XAMPP with real delivery** — Keep existing database and admin settings in `urban/.env`. Add the variables for one or both providers from `.env.example`. Set `RESEND_API_KEY` and `OTP_EMAIL_FROM` for email using a verified sender. For SMS, set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SERVICE_SID` for a Twilio Verify service with six-digit codes and SMS enabled. No `TWILIO_FROM` number is needed. Follow the setup below. Keep secrets on the server. Restart with `npm start`. Admin → Store settings → Customer verification reports which variables are present. Test receipt with a contact you control before relying on a provider. Without either provider, registration and password recovery stay unavailable.

Choose Sign up and request a code. Selecting both contacts requires a code for each. Enter the six digits in the same browser within five minutes. Resend is available after 60 seconds. Five failed attempts invalidate a code. Codes and limits are held in server memory and reset on restart. For multiple server instances use shared storage. Forgot password accepts one registered contact, verifies a new code and revokes existing customer sessions after the password changes.

In Admin → Products, enter ₹1,000 MRP and ₹700 sale price to preview 30% off and ₹300 saved. The discount is calculated from the two prices.

### Activate SMS verification with Twilio Verify

1. Create an account at https://www.twilio.com/ and verify your own mobile number. In the Twilio Console use Identity → Verify → Overview → Try out Verify. Send and check a trial SMS to your verified phone. Copy the Verify Service SID (starts with VA) from the displayed API request. If the account permits creating services, you can create a service called Urban Mobile and enable SMS, with a six-digit code length. Use your live account credentials for local testing, not Twilio's simulated test credentials.
2. Check Verify → Settings → Geo permissions. India (+91) must be allowed for SMS. Keep other destinations blocked unless needed and enable Fraud Guard when available.
3. Add your Account SID (AC...), Auth Token and Verify Service SID (VA...) to the existing `urban/.env`, using the variable names in `.env.example`. Leave the working Resend values in place. Never share secrets or commit the file. Start in normal mode with `npm start`.
4. Use a verified trial phone number to sign up and reset a password. Check Twilio Verify logs if a message fails. The local server logs numeric provider error codes and never logs real OTPs or phone numbers. With both email and SMS configured, customers can choose either or verify both; both codes must pass if both are requested.

Trial accounts limit recipients and quota. For public use, upgrade and complete the required Twilio account profile and approval. Review Indian recipient delivery and sender restrictions with Twilio before launch. SMS pricing and account eligibility are set by Twilio. The app uses Verify-generated SMS codes, bound to each local challenge and checked on the server using the Verify verification SID. Resends may reuse the provider's pending code; the app keeps its own five-minute challenge expiry and five-attempt limit.
