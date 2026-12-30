import React, { useEffect, useState, useRef } from "react";
import QRCode from "qrcode";
import {
  Gift,
  ArrowRight,
  Check,
  Phone,
  MapPin,
  Clock3,
  RefreshCw,
  Copy,
  ShieldCheck,
  Bike,
  ChevronRight,
} from "lucide-react";
const money = (n) => "₹" + n.toLocaleString("en-IN");
export const ist = (d) =>
  new Date(d).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }) + " IST";

export function Welcome({
  customer,
  claim,
  open,
  busy,
  compact = false,
  browse,
}) {
  if (customer && !customer.gift) return null;
  const ready = customer?.gift === "claimed";
  return (
    <div className={"welcomeGift " + (compact ? "compactGift" : "wrap")}>
      <div className="giftIcon">
        <Gift />
      </div>
      <div>
        <b>{ready ? "₹99 gift card claimed" : "₹99 off your first order"}</b>
        <span>
          {ready
            ? "Ready to redeem at checkout."
            : "A welcome gift for new customers."}
        </span>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          !customer
            ? open("Sign in", { signup: true })
            : ready
              ? browse("All")
              : claim()
        }
      >
        {!customer ? "Sign up & claim" : ready ? "Shop now" : "Claim ₹99"}
        <ArrowRight />
      </button>
    </div>
  );
}
export function GiftChoice({
  customer,
  claim,
  busy,
  enabled,
  setEnabled,
  amount,
}) {
  if (!customer?.gift) return null;
  return (
    <div className="giftChoice">
      <Gift />
      <div>
        <b>₹99 welcome gift</b>
        <span>
          {enabled
            ? "Applied · You save " + money(amount)
            : "Valid on your first order"}
        </span>
      </div>
      {customer.gift === "claimed" ? (
        <button
          type="button"
          aria-pressed={enabled}
          onClick={() => setEnabled(!enabled)}
        >
          {enabled ? "Remove" : "Redeem"}
        </button>
      ) : (
        <button disabled={busy} onClick={claim}>
          Claim & apply
        </button>
      )}
    </div>
  );
}
export function DeliveryInfo({ o }) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    if (!o.eta) return;
    const timer = setInterval(() => set(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [o.eta?.at]);
  return (
    <>
      {o.eta && (
        <div className="arrival">
          <Clock3 />
          <div>
            <span>
              {o.eta.at <= now
                ? "Estimate passed · Update pending"
                : "Estimated delivery"}
            </span>
            <b>{ist(o.eta.at)}</b>
            <span>{o.eta.source}</span>
          </div>
        </div>
      )}
      {o.rider && (
        <div className="assigned">
          <Bike />
          <div>
            <span>Delivery partner</span>
            <b>{o.rider.name}</b>
            <span>+91 {o.rider.phone}</span>
          </div>
          <a href={"tel:+91" + o.rider.phone}>
            <Phone />
            Call
          </a>
        </div>
      )}
    </>
  );
}
function Upi({ o, busy, send, contact }) {
  const [qr, setQr] = useState(""),
    [notice, setNotice] = useState(""),
    [now, set] = useState(Date.now);
  const url =
    "upi://pay?" +
    new URLSearchParams({
      pa: o.upi,
      pn: o.payee,
      tr: o.id,
      tn: "Urban " + o.id,
      am: o.total.toFixed(2),
      cu: "INR",
    })
      .toString()
      .replaceAll("+", "%20");
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), 1000);
    QRCode.toDataURL(url, { width: 224, margin: 3 })
      .then(setQr)
      .catch(() => setQr(""));
    return () => clearInterval(timer);
  }, [url]);
  const seconds = Math.max(0, Math.ceil((o.expiresAt - now) / 1000));
  if (!seconds)
    return (
      <p>
        Payment window closed. If you paid, contact the shop with this order ID.
        Do not pay again. {contact}
      </p>
    );
  return (
    <section className="prepay">
      <span className="subtle">
        <Clock3 />
        Reserved for {Math.floor(seconds / 60)}:
        {String(seconds % 60).padStart(2, "0")}
      </span>
      <strong>{money(o.total)}</strong>
      <b>{o.payee}</b>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(o.upi);
            setNotice("UPI ID copied");
          } catch {
            setNotice("Select the UPI ID above to copy it.");
          }
        }}
      >
        {o.upi}
        <Copy />
      </button>
      <span role="status">{notice}</span>
      {qr && <img alt="Scan with a UPI app to pay this amount" src={qr} />}
      <a className="dark" href={url}>
        Open UPI app <ArrowRight />
      </a>
      <p>
        Scan the QR or pay the UPI ID above. Check the payee and amount in your
        payment app. Never share your UPI PIN.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send({ reference: new FormData(e.currentTarget).get("reference") });
        }}
      >
        <label>
          Paid successfully? Enter your UPI reference
          <input
            name="reference"
            required
            inputMode="numeric"
            pattern="[0-9]{12}"
            maxLength={12}
            placeholder="12-digit UTR / RRN"
          />
        </label>
        <button className="dark" disabled={busy}>
          Submit for verification <ShieldCheck />
        </button>
      </form>
      <p>
        We accept your order after checking the bank credit. Find this payment
        again under My orders.
      </p>
      <button
        disabled={busy}
        className="discard"
        onClick={() =>
          confirm("Cancel this checkout? Only cancel if you haven't paid.") &&
          send({ action: "cancel" })
        }
      >
        Cancel unpaid checkout
      </button>
    </section>
  );
}
export function OrderView({
  initial,
  phone,
  api,
  busy,
  run,
  load,
  settings,
  open,
}) {
  const [o, set] = useState(initial),
    [warn, warning] = useState("");
  const version = useRef(0);
  const final = ["Delivered", "Cancelled"].includes(o.status);
  async function refresh() {
    const v = ++version.current;
    try {
      const next = await api("track", { id: o.id, phone });
      if (version.current === v) {
        set(next);
        warning("");
        if (next.status !== o.status) await load();
      }
    } catch (e) {
      if (version.current === v)
        warning("Unable to refresh. Try again or sign in.");
    }
  }
  useEffect(() => {
    if (final || busy) return;
    const tick = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(tick, 10000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      version.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [o.status, busy, final]);
  function send(data) {
    run(async () => {
      version.current++;
      const next = await api("customer/payment", { id: o.id, ...data });
      set(next);
      warning("");
      document.querySelector("aside")?.scrollTo(0, 0);
      await load();
    });
  }
  const contact = settings.phone ? (
    <a className="accent" href={"tel:" + settings.phone.replace(/[^+\d]/g, "")}>
      Call the store
    </a>
  ) : (
    <button className="accent" onClick={() => open("Contact us")}>
      Contact the store
    </button>
  );
  const steps = ["Placed", "Packed", "Shipped", "Delivered"];
  const progress = steps.indexOf(o.status);
  return (
    <div className="orderView">
      <div className="row">
        <b>#{o.id}</b>
        {!final && (
          <button disabled={busy} onClick={refresh}>
            <RefreshCw /> Refresh
          </button>
        )}
      </div>
      {warn && <p role="alert">{warn}</p>}
      <div className="statusBox" aria-live="polite">
        <strong>{o.status}</strong>
        {o.payment === "cod" && !final && (
          <span>
            Cash on delivery · Pay {money(o.total)} when your order arrives.
          </span>
        )}
        {o.status === "Awaiting payment" && (
          <span>
            {o.owner
              ? "UPI payment pending · Your order isn’t confirmed yet."
              : "Sign in and open My orders to pay."}
          </span>
        )}
        {o.status === "Payment review" && (
          <span>We’re checking your UPI payment. Please don’t pay again.</span>
        )}
        {o.status === "Cancelled" && (
          <span>
            {o.reason || "Order cancelled."} {o.refund && " · " + o.refund}
          </span>
        )}
        {o.status === "Shipped" && (
          <span>
            {o.automatic
              ? "Automatic status update · Pickup not yet confirmed"
              : "Handed to the delivery partner"}{" "}
            {o.shippedAt && " · " + ist(o.shippedAt)}
          </span>
        )}
        {o.shipAt && <span>Scheduled dispatch · {ist(o.shipAt)}</span>}
        {o.deliveredAt && <span>{ist(o.deliveredAt)}</span>}
        {progress >= 0 && (
          <div className="stages">
            {steps.map((name, i) => (
              <div key={name} className={i <= progress ? "reached" : ""}>
                <i>{i <= progress ? <Check /> : i + 1}</i>
                {name}
              </div>
            ))}
          </div>
        )}
      </div>
      <DeliveryInfo o={o} />
      {o.status === "Awaiting payment" && o.owner && (
        <Upi {...{ o, busy, send, contact }} />
      )}
      <h3>Order summary</h3>
      {o.lines.map((l) => (
        <div className="bill" key={l.id}>
          <span>
            {l.qty} × {l.name}
          </span>
          <b>{money(l.qty * l.price)}</b>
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
        <b>
          {o.payment === "upi"
            ? o.paidAt
              ? "Paid via UPI"
              : "UPI total"
            : o.cashCollectedAt
              ? "Cash collected"
              : "Cash on delivery"}
        </b>
        <b>{money(o.total)}</b>
      </div>
      {o.address && (
        <p>
          <MapPin /> {o.address} – {o.pin}
        </p>
      )}
      <p>
        Keep the order ID and delivery phone number for tracking.{" "}
        {!final && "This view refreshes automatically."}
      </p>
      {contact}
    </div>
  );
}

export function ActiveOrders({
  customer,
  setCustomer,
  api,
  run,
  busy,
  track,
  checkout,
}) {
  const [orders, set] = useState([]),
    [index, select] = useState(0);
  useEffect(() => {
    let stopped = false,
      loading = false;
    async function sync() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const current = await api("customer/active");
        if (stopped) return;
        if (current.customerId !== customer.id) {
          setCustomer(null);
          return;
        }
        set(current.orders);
        setCustomer((previous) =>
          previous?.id === customer.id &&
          (previous.gift !== current.gift ||
            previous.methods?.cod !== current.methods.cod ||
            previous.methods?.upi !== current.methods.upi)
            ? { ...previous, gift: current.gift, methods: current.methods }
            : previous,
        );
      } catch (e) {
        if (!stopped && e.status === 401) setCustomer(null);
      } finally {
        loading = false;
      }
    }
    sync();
    const timer = setInterval(sync, 10000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [api, customer.id, setCustomer, checkout]);
  if (checkout || !orders.length) return null;
  const o = orders[index % orders.length];
  return (
    <div className="liveDelivery">
      <div className="wrap">
        <div aria-live="polite">
          <b>
            {o.status}
            {o.automatic ? " · Pickup pending" : ""}
          </b>{" "}
          <span>#{o.id}</span>
          {o.eta && (
            <span>
              {" "}
              ·{" "}
              {o.eta.at > Date.now()
                ? "ETA " + ist(o.eta.at)
                : "ETA update pending"}
            </span>
          )}
        </div>
        {o.rider && (
          <a href={"tel:+91" + o.rider.phone}>
            <Phone />
            {o.rider.name} · {o.rider.phone}
          </a>
        )}
        <div className="actions">
          <button
            className="accent"
            disabled={busy}
            onClick={() =>
              run(async () => track(await api("track", { id: o.id })))
            }
          >
            {o.status === "Awaiting payment"
              ? "Continue payment"
              : "Track order"}
            <ArrowRight />
          </button>
          {orders.length > 1 && (
            <button onClick={() => select((index + 1) % orders.length)}>
              Next · {1 + (index % orders.length)}/{orders.length}
              <ChevronRight />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
