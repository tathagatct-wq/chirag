import React, { useState } from "react";
import {
  Bike,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  Clock3,
  Phone,
  ArrowUpRight,
  Check,
  LocateFixed,
  Route,
  UserRound,
  ShieldCheck,
  Pause,
  Play,
  PackageCheck,
} from "lucide-react";
import { ist } from "./order";
const money = (n) => "₹" + n.toLocaleString("en-IN");
const active = (o) => ["Placed", "Packed", "Shipped"].includes(o.status);
const dateInput = (ts) => new Date(ts + 330 * 60000).toISOString().slice(0, 16);

export function DispatchSettings({ settings: s }) {
  const [pin, setPin] = useState({ lat: s.lat || "", lng: s.lng || "" }),
    [note, setNote] = useState("");
  function locate() {
    if (!navigator.geolocation)
      return setNote("Use the coordinates from your map.");
    setNote("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPin({
          lat: coords.latitude.toFixed(6),
          lng: coords.longitude.toFixed(6),
        });
        setNote("Confirm the pin is at the shop before saving.");
      },
      () =>
        setNote("Could not locate this device. Enter coordinates manually."),
      { timeout: 12000, enableHighAccuracy: true },
    );
  }
  return (
    <>
      <div className="dispatchConfig">
        <h3>
          <ShieldCheck /> Prepaid UPI checkout
        </h3>
        <p>
          Use the shop’s registered bank details. Check each credit in your bank
          app before confirming an order. Clear both fields to pause new UPI
          payments.
        </p>
        <div className="pair">
          <label>
            Shop UPI ID
            <input
              name="upi"
              placeholder="merchant@bank"
              maxLength={193}
              defaultValue={s.upi}
            />
          </label>
          <label>
            Registered payee name
            <input
              name="payee"
              placeholder="Name shown by the bank"
              maxLength={80}
              defaultValue={s.payee}
            />
          </label>
        </div>
      </div>
      <div className="dispatchConfig">
        <h3>
          <Bike /> Delivery schedule
        </h3>
        <p>
          Orders confirmed between opening and 6 pm IST switch to Shipped after
          30 minutes. Outside these hours, update the status manually. Changes
          affect future confirmations.
        </p>
        <div className="pair">
          <label>
            Opens at (IST)
            <input
              type="time"
              name="opensAt"
              max="17:59"
              required
              defaultValue={s.opensAt || "09:00"}
            />
          </label>
          <label>
            Sunday
            <select name="sunday" defaultValue={s.sunday || "closed"}>
              <option value="closed">Closed</option>
              <option value="open">Open</option>
            </select>
          </label>
        </div>
        <h3>
          <MapPin /> Shop location
        </h3>
        <p>
          For delivery estimates, enter the dispatch point or use this device
          while at the shop.
        </p>
        <div className="pair">
          {["lat", "lng"].map((k) => (
            <label key={k}>
              {k === "lat" ? "Latitude" : "Longitude"}
              <input
                name={k}
                value={pin[k]}
                onChange={(e) => setPin({ ...pin, [k]: e.target.value })}
                type="number"
                step="any"
                min={k === "lat" ? -90 : -180}
                max={k === "lat" ? 90 : 180}
              />
            </label>
          ))}
        </div>
        <button className="accent" type="button" onClick={locate}>
          <LocateFixed />
          Use current location
        </button>
        {note && <small role="status">{note}</small>}
      </div>
    </>
  );
}
export function Team({ riders, orders, change, busy, showJobs }) {
  const [editing, set] = useState(null),
    [q, setQ] = useState("");
  const profiles = riders.filter((r) =>
    (r.name + " " + r.phone).toLowerCase().includes(q.trim().toLowerCase()),
  );
  const jobs = (id) =>
    orders.filter((o) => active(o) && o.riderId === id).length;
  const edit = (r) => {
    set(r);
    window.scrollTo(0, 0);
  };
  return (
    <div className="team">
      <div className="row teamHeader">
        <div>
          <h3>Delivery partners</h3>
          <small>
            {riders.filter((r) => r.available).length} available ·{" "}
            {orders.filter((o) => active(o) && !o.riderId).length} orders
            unassigned
          </small>
        </div>
        <button className="dark" onClick={() => edit({ available: true })}>
          <Plus />
          Add partner
        </button>
      </div>
      {editing && (
        <form
          className="panel dispatchConfig"
          key={editing.id || "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            change(
              "rider",
              {
                ...values,
                id: editing.id,
                available: values.available === "yes",
              },
              "Delivery profile saved",
              () => {
                set(null);
                setQ("");
              },
            );
          }}
        >
          <h3>
            <UserRound />
            {editing.id ? "Edit delivery profile" : "New delivery partner"}
          </h3>
          <div className="pair">
            <label>
              Full name
              <input
                autoFocus
                name="name"
                defaultValue={editing.name}
                placeholder="Partner name"
                required
                minLength={2}
                maxLength={70}
              />
            </label>
            <label>
              Mobile number
              <input
                name="phone"
                type="tel"
                maxLength={10}
                pattern="[6-9][0-9]{9}"
                defaultValue={editing.phone}
                placeholder="10-digit number"
                required
              />
            </label>
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              name="available"
              value="yes"
              defaultChecked={editing.available}
            />
            Available for new assignments
          </label>
          <p>
            Assigned customers will see this name and phone number while their
            delivery is active.
          </p>
          <div className="actions">
            <button disabled={busy} className="dark">
              <Check />
              Save profile
            </button>
            <button type="button" onClick={() => set(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {riders.length > 0 && (
        <input
          type="search"
          placeholder="Search by name or mobile"
          aria-label="Search delivery team"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      {!profiles.length && !editing && (
        <div className="panel teamEmpty">
          <Bike />
          <h3>
            {riders.length
              ? "No matching partners"
              : "Create your delivery team"}
          </h3>
          <p>
            {riders.length
              ? "Try another name or number."
              : "Add a partner here, then assign them from Orders."}
          </p>
        </div>
      )}
      <div className="partnerList">
        {profiles.map((r) => (
          <section className="panel partner" key={r.id}>
            <div className="row">
              <div className="initials">
                {r.name
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase()}
              </div>
              <span className={r.available ? "available" : "off"}>
                {r.available ? "Available" : "Off duty"}
              </span>
            </div>
            <h3>{r.name}</h3>
            <a href={"tel:+91" + r.phone}>
              <Phone />
              +91 {r.phone}
            </a>
            <button disabled={!jobs(r.id)} onClick={() => showJobs(r.id)}>
              {jobs(r.id)} active deliveries <ArrowUpRight />
            </button>
            <div className="row">
              <button onClick={() => edit(r)}>
                <Pencil />
                Edit
              </button>
              <button
                className="discard"
                disabled={busy}
                onClick={() =>
                  confirm("Delete " + r.name + "’s delivery profile?") &&
                  change(
                    "rider",
                    { id: r.id, action: "delete" },
                    "Partner removed",
                    () => set(null),
                  )
                }
              >
                <Trash2 />
                Delete
              </button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function DeliveryTime({ o, settings: s, api, run, busy, change }) {
  const [value, setValue] = useState(o.eta ? dateInput(o.eta.at) : ""),
    [estimate, set] = useState(null);
  const origin = s.lat && s.lng ? s.lat + "," + s.lng : s.address;
  const destination = o.location
    ? o.location.lat + "," + o.location.lng
    : o.address + " " + o.pin;
  const maps =
    "https://www.google.com/maps/dir/?" +
    new URLSearchParams({
      api: "1",
      origin,
      destination,
      travelmode: "driving",
    });
  const canRoute = !!(s.lat && s.lng && o.location);
  return (
    <section className="etaBox">
      <b>
        <Clock3 />
        Estimated arrival
      </b>
      <div className="actions">
        <a className="accent" href={maps} target="_blank" rel="noreferrer">
          Open directions <ArrowUpRight />
        </a>
        {canRoute && (
          <button
            className="soft"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const v = await api("admin/route", { id: o.id });
                set(v);
                setValue(dateInput(Math.ceil(v.at / 60000) * 60000));
              })
            }
          >
            <Route />
            Calculate ETA
          </button>
        )}
      </div>
      {estimate ? (
        <small>
          {estimate.source} · {estimate.km} km · About {estimate.minutes} min
          from dispatch. No live traffic. Check before sharing.
        </small>
      ) : (
        <small>
          {canRoute
            ? "Calculate from both pins or enter a time manually."
            : "A pin is missing. Check directions and enter an arrival time."}
        </small>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          change(
            "eta",
            {
              id: o.id,
              at: Date.parse(value + ":00+05:30"),
              source: estimate?.source,
            },
            "Delivery time shared with customer",
          );
        }}
      >
        <label>
          Arrival time (IST)
          <input
            type="datetime-local"
            required
            value={value}
            onChange={(e) => {
              set(null);
              setValue(e.target.value);
            }}
          />
        </label>
        <button className="soft" disabled={busy || !value}>
          Share ETA
        </button>
      </form>
      {o.eta && (
        <div className="actions">
          <small>Shared · {ist(o.eta.at)}</small>
          <button
            disabled={busy}
            className="discard"
            onClick={() =>
              change("eta", { id: o.id, at: null }, "Estimate removed", () => {
                setValue("");
                set(null);
              })
            }
          >
            Clear
          </button>
        </div>
      )}
    </section>
  );
}
export function AdminOrder({
  showProfile,
  o,
  riders,
  busy,
  change,
  api,
  run,
  settings,
  go,
}) {
  const rider = riders.find((r) => r.id === o.riderId);
  const collect = o.payment === "cod" && !!o.confirmedAt;
  const review = o.status === "Payment review";
  function status(status) {
    if (status === "Delivered" && collect) {
      if (
        confirm(
          "Confirm delivery and collection of " + money(o.total) + " in full?",
        )
      )
        change(
          "status",
          { id: o.id, status, cashCollected: o.total },
          "Delivered · COD collected",
        );
      return;
    }
    const msg =
      status === "Cancelled" && o.paidAt
        ? "Cancel this order and restore stock? You must refund the customer separately."
        : status === "Shipped"
          ? "Confirm the parcel was handed to a delivery partner?"
          : "Mark order " + status + "?";
    if (confirm(msg)) change("status", { id: o.id, status }, "Order updated");
  }
  function payment(action) {
    if (
      confirm(
        action === "approve"
          ? "Confirm you received " +
              money(o.total) +
              " with the matching bank reference?"
          : "Reject this payment and release the stock? Check your bank first.",
      )
    ) {
      change(
        "payment",
        { id: o.id, reference: o.reference, amount: o.total, action },
        action === "approve"
          ? "Payment verified · Order placed"
          : "Payment declined",
      );
    }
  }
  return (
    <section className="panel dispatchOrder">
      <div className="orderHeading">
        <div>
          <small>
            #{o.id} · {ist(o.date)}
          </small>
          <h3>{o.name}</h3>
          {o.customerId && (
            <button
              className="accent profileShortcut"
              onClick={() => showProfile(o.customerId)}
            >
              Customer profile <ArrowUpRight />
            </button>
          )}
        </div>
        <span className={"pill " + o.status.split(" ")[0]}>{o.status}</span>
      </div>
      <div className="dispatchDetails">
        <div>
          <a className="accent" href={"tel:+91" + o.phone}>
            <Phone />
            {o.phone}
          </a>
          <p>
            {o.address} – {o.pin}
          </p>
          <small>
            {o.payment === "upi"
              ? o.paidAt
                ? "UPI verified · " + ist(o.paidAt)
                : "UPI · Not confirmed"
              : o.cashCollectedAt
                ? "COD collected · " + ist(o.cashCollectedAt)
                : collect && o.status !== "Cancelled"
                  ? "COD · Collect " + money(o.total) + " at delivery"
                  : "Cash on delivery"}
          </small>
        </div>
        <div>
          {o.lines.map((l) => (
            <div className="bill" key={l.id}>
              <span>
                {l.qty} × {l.name}
              </span>
              <b>{money(l.price * l.qty)}</b>
            </div>
          ))}
          {o.discount > 0 && (
            <div className="bill accent">
              <span>Welcome gift</span>
              <b>−{money(o.discount)}</b>
            </div>
          )}
          <div className="bill">
            <span>Delivery</span>
            <b>
              {o.total +
                (o.discount || 0) -
                o.lines.reduce((n, l) => n + l.price * l.qty, 0) >
              0
                ? "₹59"
                : "Free"}
            </b>
          </div>
          <div className="bill grand">
            <b>Total</b>
            <b>{money(o.total)}</b>
          </div>
        </div>
      </div>
      {o.status === "Awaiting payment" && (
        <small>Stock reserved until {ist(o.expiresAt)}. Do not dispatch.</small>
      )}
      {o.reference && (
        <div className={review ? "reviewPay" : "paymentMeta"}>
          <b>UPI reference · {o.reference}</b> <span>To {o.upi}</span>
          {review && (
            <>
              <p>
                Match the reference and {money(o.total)} in the shop’s bank
                statement before accepting.
              </p>
              <div className="actions">
                <button
                  className="dark"
                  disabled={busy}
                  onClick={() => payment("approve")}
                >
                  <ShieldCheck />
                  Confirm bank credit
                </button>
                <button
                  className="discard"
                  disabled={busy}
                  onClick={() => payment("reject")}
                >
                  Reject payment
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {o.reason && <p>{o.reason}</p>}
      {o.refund && (
        <div className="actions">
          <b>{o.refund}</b>
          {o.refund === "Refund due" && (
            <button
              className="soft"
              disabled={busy}
              onClick={() =>
                confirm("Already sent the full refund through your bank?") &&
                change("refund", { id: o.id }, "Refund marked as sent")
              }
            >
              Mark refund sent
            </button>
          )}
        </div>
      )}
      {active(o) && (
        <>
          <div className="dispatchControls">
            <section>
              <b>
                <Bike />
                Delivery partner
              </b>
              {riders.length ? (
                <select
                  aria-label="Delivery partner"
                  disabled={busy}
                  value={o.riderId || ""}
                  onChange={(e) =>
                    change(
                      "assign",
                      { id: o.id, riderId: e.target.value || null },
                      "Assignment updated",
                    )
                  }
                >
                  <option value="">Unassigned</option>
                  {riders
                    .filter((r) => r.available || r.id === o.riderId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} · {r.phone}
                      </option>
                    ))}
                </select>
              ) : (
                <button className="soft" onClick={() => go("Delivery")}>
                  <Plus />
                  Create partner profile
                </button>
              )}
              {rider && (
                <a className="accent" href={"tel:+91" + rider.phone}>
                  <Phone />
                  {rider.phone}
                </a>
              )}
              <small>
                {rider
                  ? "Contact visible in customer tracking."
                  : "Choose a partner to share their contact."}
              </small>
              {o.status === "Shipped" ? (
                <small>
                  {o.automatic
                    ? "Automatic update · Confirm pickup below"
                    : "Pickup confirmed"}{" "}
                  {o.shippedAt && " · " + ist(o.shippedAt)}
                </small>
              ) : o.shipAt ? (
                <div className="actions">
                  <small>
                    {o.paused
                      ? "Automatic shipping paused"
                      : "Auto-ship · " + ist(o.shipAt)}
                  </small>
                  <button
                    disabled={busy}
                    onClick={() =>
                      change(
                        "pause",
                        { id: o.id, paused: !o.paused },
                        "Dispatch schedule updated",
                      )
                    }
                  >
                    {o.paused ? (
                      <>
                        <Play />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause />
                        Pause
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <small>Manual dispatch</small>
              )}
            </section>
            <DeliveryTime {...{ o, api, run, settings, busy, change }} />
          </div>
          <div className="actions fulfil">
            {o.status === "Placed" && (
              <button
                className="soft"
                disabled={busy}
                onClick={() => status("Packed")}
              >
                <PackageCheck />
                Mark packed
              </button>
            )}
            {(o.status !== "Shipped" || o.automatic) && (
              <button
                className="dark"
                disabled={busy}
                onClick={() => status("Shipped")}
              >
                <Bike />
                {o.automatic ? "Confirm pickup" : "Mark shipped"}
              </button>
            )}
            {o.automatic && (
              <button
                className="soft"
                disabled={busy}
                onClick={() => status("Packed")}
              >
                Return to packed
              </button>
            )}
            {o.status === "Shipped" && (
              <button
                className="soft"
                disabled={busy}
                onClick={() => status("Delivered")}
              >
                <Check />
                {collect ? "Confirm COD & delivery" : "Mark delivered"}
              </button>
            )}
            <button
              className="discard"
              disabled={busy}
              onClick={() => status("Cancelled")}
            >
              Cancel order
            </button>
          </div>
        </>
      )}
      {o.deliveredAt && <small>Delivered · {ist(o.deliveredAt)}</small>}
    </section>
  );
}
