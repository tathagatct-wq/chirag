import { DeliveryInfo } from "./order";
import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  ArrowLeft,
  MapPin,
  Camera,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Check,
  Package,
  LocateFixed,
  Eye,
  EyeOff,
  Mail,
  Smartphone,
  CreditCard,
  Banknote,
  ChevronRight,
  UserRound,
  MapPinned,
} from "lucide-react";

export function MapLink({ point }) {
  if (!point) return null;
  return (
    <a
      className="maplink"
      target="_blank"
      rel="noreferrer"
      href={
        "https://www.google.com/maps/search/?api=1&query=" +
        point.lat +
        "," +
        point.lng
      }
    >
      <MapPinned />
      View pin on Google Maps
    </a>
  );
}

export function Avatar({ customer }) {
  return customer?.photo ? (
    <img src={customer.photo} alt="" className="avatar" />
  ) : customer ? (
    <span className="avatar initials">{customer.name[0].toUpperCase()}</span>
  ) : (
    <UserRound />
  );
}
function Photo({ value, set }) {
  const [error, E] = useState(""),
    [loading, L] = useState(false);
  async function choose(e) {
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    E("");
    L(true);
    try {
      if (f.size > 12 * 1024 * 1024) throw Error();
      const bmp = await createImageBitmap(f);
      const c = document.createElement("canvas");
      c.width = c.height = 280;
      const size = Math.min(bmp.height, bmp.width);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 280, 280);
      ctx.drawImage(
        bmp,
        (bmp.width - size) / 2,
        (bmp.height - size) / 2,
        size,
        size,
        0,
        0,
        280,
        280,
      );
      bmp.close();
      set(c.toDataURL("image/jpeg", 0.83));
    } catch {
      E("Choose a JPG, PNG or WebP up to 12 MB.");
    } finally {
      L(false);
    }
  }
  return (
    <div>
      <div className="choosephoto">
        <label>
          <span>
            {value ? <img src={value} alt="Profile preview" /> : <Camera />}
          </span>
          {loading
            ? "Reading photo…"
            : value
              ? "Change photo"
              : "Add photo (optional)"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={choose}
            disabled={loading}
          />
        </label>
        {value && (
          <button type="button" disabled={loading} onClick={() => set("")}>
            Remove
          </button>
        )}
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
function Secret({ fresh = false, confirm = false }) {
  const [visible, toggle] = useState(false);
  return (
    <label>
      {confirm ? "Confirm password" : fresh ? "New password" : "Password"}
      <div className="password">
        <input
          required
          type={visible ? "text" : "password"}
          name={confirm ? "confirm" : "password"}
          autoComplete={fresh ? "new-password" : "current-password"}
          minLength={fresh ? 10 : 1}
          maxLength={128}
          placeholder={
            confirm
              ? "Repeat your password"
              : fresh
                ? "At least 10 characters"
                : "Enter your password"
          }
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => toggle(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </label>
  );
}
export function Auth({
  api,
  run,
  busy,
  onSuccess,
  signupFirst,
  checkout,
  clear,
  verification,
}) {
  const emailReady = verification.email || verification.preview,
    phoneReady = verification.phone || verification.preview;
  const available = emailReady || phoneReady,
    both = emailReady && phoneReady;
  const contactLabel = both
    ? "Email or mobile number"
    : emailReady
      ? "Email address"
      : "Mobile number";

  const [mode, setMode] = useState(signupFirst ? "signup" : "login"),
    [data, setData] = useState({ login: "", email: "", phone: "", name: "" }),
    [photo, P] = useState(""),
    [challenge, C] = useState(null),
    [until, U] = useState(0),
    [now, N] = useState(Date.now()),
    [dual, D] = useState(false),
    [channel, K] = useState(emailReady ? "email" : "phone"),
    [changed, done] = useState(false);
  const signup = mode === "signup",
    reset = mode === "reset",
    login = mode === "login";
  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  const form = useRef();
  useEffect(() => {
    form.current.closest("aside").scrollTop = 0;
  }, [mode, challenge]);
  useEffect(() => {
    if (!challenge) return;
    const t = setInterval(() => N(Date.now()), 1000);
    return () => clearInterval(t);
  }, [challenge]);
  function change(next) {
    clear();
    setMode(next);
    C(null);
    done(false);
  }
  const field = (k) => ({
    value: data[k],
    onChange: (e) => setData({ ...data, [k]: e.target.value }),
    name: k,
    readOnly: busy,
  });
  function request() {
    const target = signup
      ? Object.fromEntries(
          (dual ? ["email", "phone"] : [channel]).map((k) => [
            k,
            data[k].trim(),
          ]),
        )
      : { [data.login.includes("@") ? "email" : "phone"]: data.login.trim() };
    run(async () => {
      const result = await api("customer/code", { purpose: mode, ...target });
      C({ ...result, target });
      N(Date.now());
      U(Date.now() + 1000 * result.retryAfter);
    });
  }
  function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (login)
      return run(async () => onSuccess(await api("customer/login", fields)));
    if (!challenge) return request();
    run(async () => {
      if (reset && fields.password !== fields.confirm)
        throw Error("Both passwords must match.");
      const codes = Object.fromEntries(
        Object.keys(challenge.target).map((k) => [k, fields[k + "Code"]]),
      );
      const response = await api("customer/" + mode, {
        token: challenge.token,
        codes,
        password: fields.password,
        name: data.name,
        photo: signup ? photo : undefined,
      });
      if (reset) {
        change("login");
        done(true);
      } else onSuccess(response);
    });
  }
  const title = challenge
    ? reset
      ? "Choose a new password"
      : "Verify your details"
    : login
      ? "Welcome back"
      : signup
        ? "Create your account"
        : "Forgot password?";
  return (
    <div className="customer access" ref={form}>
      <div className="access-cover">
        <span className="mark">
          <i />
          <i />
        </span>
        <span>URBAN MOBILE</span>
      </div>
      <div className="access-main">
        <h2>{title}</h2>
        {changed ? (
          <div className="confirmed">
            <Check />
            Password updated. Sign in again.
          </div>
        ) : checkout && !challenge && !reset && (login || available) ? (
          <p>
            Sign in or create an account to finish checkout. Your bag is saved.
          </p>
        ) : !login && !available ? (
          <p role="status">
            Verification is temporarily unavailable. Please contact the store or
            try again later.
          </p>
        ) : !challenge ? (
          <p>
            {reset
              ? "Enter your registered " +
                contactLabel.toLowerCase() +
                " to request a reset code."
              : signup
                ? "Save delivery addresses and track every order."
                : "Sign in to manage your profile and orders."}
          </p>
        ) : null}
        {!reset && !challenge && (
          <div className="switcher">
            {["Sign in", "Sign up"].map((label, i) => (
              <button
                key={label}
                disabled={busy}
                aria-pressed={signup === !!i}
                onClick={() => change(i ? "signup" : "login")}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {(login || available) && (
          <form onSubmit={submit} key={mode + (challenge?.token || "")}>
            {challenge ? (
              <>
                <p className="deliverynote">
                  {challenge.preview
                    ? "Local demo · Check the server terminal for the code."
                    : reset
                      ? "If this account exists, a code has been sent."
                      : "Enter the code sent to each contact below."}{" "}
                  Codes expire in 5 minutes.
                </p>
                {Object.entries(challenge.target).map(([kind, target]) => (
                  <label key={kind}>
                    {kind === "email" ? "Email" : "SMS"} code · {target}
                    <input
                      className="codeinput"
                      name={kind + "Code"}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      required
                      pattern="[0-9]{6}"
                      maxLength={6}
                    />
                  </label>
                ))}
                <div className="row codeactions">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => change(mode)}
                  >
                    Edit details
                  </button>
                  <button
                    type="button"
                    disabled={busy || remaining > 0}
                    onClick={request}
                  >
                    {remaining ? "Resend in " + remaining + "s" : "Resend code"}
                  </button>
                </div>
                <Secret fresh />
                {reset && <Secret fresh confirm />}
              </>
            ) : signup ? (
              <>
                <Photo value={photo} set={P} />
                <label>
                  Full name
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    {...field("name")}
                    autoComplete="name"
                    placeholder="Your full name"
                  />
                </label>
                {both && (
                  <div className="row contactpick">
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={channel === "email"}
                      onClick={() => K("email")}
                    >
                      <Mail />
                      Email
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={channel === "phone"}
                      onClick={() => K("phone")}
                    >
                      <Smartphone />
                      Mobile
                    </button>
                  </div>
                )}
                {(channel === "email" || dual) && (
                  <label>
                    Email address
                    <input
                      {...field("email")}
                      required
                      autoComplete="email"
                      type="email"
                      maxLength="190"
                      placeholder="you@example.com"
                    />
                  </label>
                )}
                {(channel === "phone" || dual) && (
                  <label>
                    Mobile number
                    <input
                      {...field("phone")}
                      type="tel"
                      required
                      autoComplete="tel"
                      maxLength="24"
                      placeholder="10-digit Indian mobile number"
                    />
                  </label>
                )}
                {both && (
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={dual}
                      onChange={(e) => D(e.target.checked)}
                    />
                    Verify both email and mobile
                  </label>
                )}
              </>
            ) : (
              <>
                <label>
                  {login ? "Email or mobile number" : contactLabel}
                  <input
                    type={
                      reset && !phoneReady
                        ? "email"
                        : reset && !emailReady
                          ? "tel"
                          : "text"
                    }
                    {...field("login")}
                    required
                    maxLength={190}
                    autoComplete="username"
                    placeholder={
                      login || both
                        ? "Email or Indian mobile number"
                        : contactLabel
                    }
                  />
                </label>
                {login && (
                  <>
                    <Secret />
                    <button
                      disabled={busy}
                      className="forgot"
                      type="button"
                      onClick={() => change("reset")}
                    >
                      Forgot password?
                    </button>
                  </>
                )}
              </>
            )}
            <button className="dark" disabled={busy}>
              {busy
                ? "Please wait…"
                : login
                  ? "Sign in"
                  : challenge
                    ? signup
                      ? "Verify & create account"
                      : "Reset password"
                    : dual && signup
                      ? "Send verification codes"
                      : "Send verification code"}
              <ArrowRight />
            </button>
            {reset && (
              <button
                type="button"
                className="back"
                disabled={busy}
                onClick={() => change("login")}
              >
                <ArrowLeft />
                Back to sign in
              </button>
            )}
          </form>
        )}
        {reset && !available && (
          <button
            type="button"
            className="back"
            onClick={() => change("login")}
          >
            <ArrowLeft />
            Back to sign in
          </button>
        )}
      </div>
    </div>
  );
}
function GeoPin({ point, set }) {
  const [note, N] = useState(""),
    [waiting, W] = useState(false);
  function locate() {
    if (!navigator.geolocation) {
      N("Location is unavailable. Enter your address manually.");
      return;
    }
    W(true);
    N("Waiting for your device…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        set({
          lat: +coords.latitude.toFixed(6),
          lng: +coords.longitude.toFixed(6),
        });
        N(
          "Approximate accuracy " +
            Math.ceil(coords.accuracy) +
            " m. Check the pin before saving.",
        );
        W(false);
      },
      (e) => {
        W(false);
        N(
          e.code === 1
            ? "Location permission denied. Enter your address manually."
            : "Location unavailable. Try again or type your address.",
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }
  return (
    <div className="geopin">
      <button
        className="accent"
        type="button"
        disabled={waiting}
        onClick={locate}
      >
        <LocateFixed />
        {waiting ? "Locating…" : "Use current location"}
      </button>
      <small>
        Optional GPS pin for delivery and route estimates using a map provider.
        Please also fill in the street address and PIN code.
      </small>
      {note && <small role="status">{note}</small>}
      {point && (
        <>
          <small>
            {point.lat}, {point.lng}
          </small>
          <div className="row">
            <MapLink point={point} />
            <button
              type="button"
              onClick={() => {
                set(null);
                N("");
              }}
            >
              Remove pin
            </button>
          </div>
        </>
      )}
    </div>
  );
}
function EditAddress({ initial: a, customer, save, back, busy }) {
  const [point, set] = useState(a.location || null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        save({
          ...data,
          action: "save",
          id: a.id,
          makeDefault: data.makeDefault === "on",
          location: point,
        });
      }}
    >
      <button type="button" className="back" onClick={back}>
        <ArrowLeft />
        Back
      </button>
      <h3>{a.id ? "Edit address" : "New delivery address"}</h3>
      <label>
        Address label
        <input
          name="label"
          required
          defaultValue={a.label || (!customer.addresses.length ? "Home" : "")}
          placeholder="Home, work, family…"
          maxLength="32"
        />
      </label>
      <label>
        Recipient name
        <input
          name="name"
          required
          defaultValue={a.name || customer.name}
          autoComplete="shipping name"
          minLength="2"
          maxLength="80"
        />
      </label>
      <label>
        Delivery mobile number
        <input
          name="phone"
          type="tel"
          required
          defaultValue={a.phone || customer.phone || ""}
          autoComplete="shipping tel"
          maxLength="24"
          placeholder="10-digit Indian number"
        />
      </label>
      <GeoPin point={point} set={set} />
      <label>
        Full delivery address
        <textarea
          name="address"
          defaultValue={a.address}
          required
          minLength="8"
          maxLength="350"
          autoComplete="shipping street-address"
          placeholder="House / flat no., street, locality, city and state"
        />
      </label>
      <label>
        PIN code
        <input
          required
          name="pin"
          autoComplete="shipping postal-code"
          pattern="[1-9][0-9]{5}"
          inputMode="numeric"
          maxLength="6"
          defaultValue={a.pin}
          placeholder="6 digits"
        />
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          name="makeDefault"
          defaultChecked={
            !customer.addresses.length || a.id === customer.defaultId
          }
          disabled={!customer.addresses.length || a.id === customer.defaultId}
        />
        Use as default address
      </label>
      <button className="dark" disabled={busy}>
        Save address <Check />
      </button>
    </form>
  );
}

export function Account({
  customer,
  setCustomer,
  api,
  run,
  busy,
  clear,
  checkout,
  place,
  total,
  logout,
  welcome,
  track,
  methods,
}) {
  const [page, setPage] = useState(checkout ? "addresses" : "overview"),
    [payment, pickMethod] = useState(
      methods.upi ? "upi" : methods.cod ? "cod" : "",
    ),
    [selected, select] = useState(customer.defaultId),
    [editing, edit] = useState({}),
    [orders, setOrders] = useState([]),
    [photo, P] = useState(customer.photo);
  const ref = useRef();
  useEffect(() => {
    if (ref.current) ref.current.closest("aside").scrollTop = 0;
  }, [page]);
  useEffect(() => {
    if (page !== "orders") return;
    let cancelled = false;
    const id = setInterval(async () => {
      if (document.hidden) return;
      try {
        const data = await api("customer/orders");
        if (!cancelled) setOrders(data);
      } catch {}
    }, 10000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [page, api]);
  function go(next) {
    clear();
    setPage(next);
  }
  function save(data) {
    run(async () => {
      const result = await api("customer/address", data);
      setCustomer(result.customer);
      select(result.selected || result.customer.defaultId);
      go("addresses");
    });
  }
  function editAddress(a) {
    edit(a);
    go("edit");
  }
  const back = (
    <button className="back" type="button" onClick={() => go("overview")}>
      <ArrowLeft />
      My account
    </button>
  );
  const address = customer.addresses.find((a) => a.id === selected);
  return (
    <div className="customer" ref={ref}>
      {page === "overview" && (
        <>
          <div className="identity">
            <Avatar customer={customer} />
            <div>
              <strong>{customer.name}</strong>
              {customer.email && <small>{customer.email}</small>}
              {customer.phone && <small>+91 {customer.phone}</small>}
            </div>
          </div>
          {welcome}
          <div className="accountmenu">
            <button
              onClick={() => {
                P(customer.photo);
                go("profile");
              }}
            >
              <Pencil />
              Edit profile
              <ChevronRight />
            </button>
            <button onClick={() => go("addresses")}>
              <MapPin />
              Saved addresses ({customer.addresses.length})<ChevronRight />
            </button>
            <button
              onClick={() =>
                run(async () => {
                  setOrders(await api("customer/orders"));
                  go("orders");
                })
              }
            >
              <Package />
              My orders
              <ChevronRight />
            </button>
            <button onClick={logout} disabled={busy}>
              <LogOut />
              Sign out
            </button>
          </div>
        </>
      )}
      {page === "profile" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = new FormData(e.currentTarget).get("name");
            run(async () => {
              setCustomer(await api("customer/profile", { name, photo }));
              go("overview");
            });
          }}
        >
          {back}
          <Photo value={photo} set={P} />
          <label>
            Full name
            <input
              required
              name="name"
              defaultValue={customer.name}
              minLength="2"
              maxLength="80"
            />
          </label>
          <button className="dark" disabled={busy}>
            Save profile
          </button>
        </form>
      )}
      {page === "orders" && (
        <>
          {back}
          <h3>My orders</h3>
          {!orders.length && (
            <p>Your orders will appear here after checkout.</p>
          )}
          {orders.map((o) => (
            <div className="delivery" key={o.id}>
              <div className="row">
                <b>#{o.id}</b>
                <span className="accent">{o.status}</span>
              </div>
              <p>
                {new Date(o.date).toLocaleDateString("en-IN")} · ₹
                {o.total.toLocaleString("en-IN")} ·{" "}
                {o.payment === "cod" ? "Cash on delivery" : "Prepaid UPI"}
              </p>
              {o.lines.map((l) => (
                <small key={l.id}>
                  {l.qty} × {l.name}
                </small>
              ))}
              <p>
                {o.address} – {o.pin}
              </p>
              <DeliveryInfo o={o} />
              <button className="accent follow" onClick={() => track(o)}>
                {o.status === "Awaiting payment"
                  ? "Continue payment"
                  : "Track order"}
                <ChevronRight />
              </button>
            </div>
          ))}
        </>
      )}
      {page === "edit" && (
        <EditAddress
          initial={editing}
          {...{ customer, busy, save }}
          back={() => go("addresses")}
        />
      )}
      {page === "addresses" && (
        <>
          {!checkout && back}
          <h3>{checkout ? "Deliver to" : "Saved addresses"}</h3>
          {!customer.addresses.length && (
            <p>
              {checkout
                ? "Add a delivery address to continue."
                : "Save a home or work address for faster checkout."}
            </p>
          )}
          {customer.addresses.map((a) => (
            <div
              className={
                "delivery " + (checkout && a.id === selected ? "chosen" : "")
              }
              key={a.id}
            >
              <label>
                {checkout && (
                  <input
                    type="radio"
                    name="destination"
                    checked={selected === a.id}
                    onChange={() => select(a.id)}
                  />
                )}
                <div>
                  <b>{a.label}</b>
                  {a.id === customer.defaultId && (
                    <span className="default">Default</span>
                  )}
                  <p>
                    {a.name} · {a.phone}
                  </p>
                  <p>
                    {a.address} – {a.pin}
                  </p>
                </div>
              </label>
              <MapLink point={a.location} />
              <div className="editrow">
                <button onClick={() => editAddress(a)}>
                  <Pencil />
                  Edit
                </button>
                {!checkout && a.id !== customer.defaultId && (
                  <button
                    onClick={() => save({ id: a.id, action: "default" })}
                    disabled={busy}
                  >
                    Set default
                  </button>
                )}
                {!checkout && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Remove this address?"))
                        save({ id: a.id, action: "remove" });
                    }}
                  >
                    <Trash2 />
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
          <button className="addaddress" onClick={() => editAddress({})}>
            <Plus />
            Add address
          </button>
          {checkout && (
            <fieldset className="payPicker">
              <legend>Payment method</legend>
              {[
                [
                  "upi",
                  CreditCard,
                  "Prepaid UPI",
                  "Pay by QR or UPI app. We’ll confirm your order after verifying the payment.",
                ],
                [
                  "cod",
                  Banknote,
                  "Cash on delivery",
                  "Pay " + total + " in cash when your order arrives.",
                ],
              ].map(
                ([key, Icon, label, details]) =>
                  methods[key] && (
                    <label
                      key={key}
                      className={payment === key ? "picked" : ""}
                    >
                      <input
                        type="radio"
                        name="payment"
                        checked={payment === key}
                        value={key}
                        onChange={() => {
                          clear();
                          pickMethod(key);
                        }}
                      />
                      <Icon />
                      <span>
                        <b>{label}</b>
                        <small>{details}</small>
                      </span>
                    </label>
                  ),
              )}
              {!methods.cod && !methods.upi ? (
                <p>
                  Checkout is temporarily unavailable. Please contact the shop.
                </p>
              ) : (
                !methods[payment] && (
                  <p role="status">
                    Payment options have changed. Choose a method to continue.
                  </p>
                )
              )}
            </fieldset>
          )}
          {checkout && address && (
            <button
              disabled={busy || !methods[payment]}
              className="dark"
              onClick={() => place(address.id, payment)}
            >
              {!methods[payment]
                ? "Choose payment method"
                : payment === "cod"
                  ? "Place COD order"
                  : "Continue to UPI"}{" "}
              · {total}
            </button>
          )}
        </>
      )}
    </div>
  );
}
