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
  ShieldCheck,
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
export function Auth({ api, run, busy, onSuccess, checkout, clear }) {
  const [signup, S] = useState(false),
    [photo, P] = useState(""),
    [visible, V] = useState(false);
  function send(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      if (signup && !d.email.trim() && !d.phone.trim())
        throw Error("Enter your email or mobile number to sign up.");
      const customer = await api(
        signup ? "customer/signup" : "customer/login",
        { ...d, photo },
      );
      onSuccess(customer);
    });
  }
  return (
    <div className="customer">
      {checkout && (
        <div className="notice">
          <ShieldCheck />
          <div>
            <strong>Sign in to checkout</strong>
            <small>
              Your bag is saved. Continue to choose a delivery address.
            </small>
          </div>
        </div>
      )}
      <div className="switcher">
        {["Sign in", "Sign up"].map((v, i) => (
          <button
            key={v}
            aria-pressed={signup === !!i}
            onClick={() => {
              S(!!i);
              V(false);
              clear();
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <form onSubmit={send} key={String(signup)}>
        {signup ? (
          <>
            <Photo value={photo} set={P} />
            <label>
              Full name
              <input
                required
                name="name"
                autoComplete="name"
                minLength="2"
                maxLength="80"
                placeholder="Your full name"
              />
            </label>
            <div className="orline">Enter an email, mobile number or both</div>
            <label>
              Email
              <input
                name="email"
                autoComplete="email"
                type="email"
                maxLength="190"
                placeholder="you@example.com"
              />
            </label>
            <label>
              Mobile number
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="10-digit Indian number"
                maxLength="24"
              />
            </label>
          </>
        ) : (
          <label>
            Email or mobile number
            <input
              required
              name="login"
              autoComplete="username"
              placeholder="Enter your email or mobile number"
              maxLength="190"
            />
          </label>
        )}
        <label>
          Password
          <div className="password">
            <input
              required
              name="password"
              type={visible ? "text" : "password"}
              minLength={signup ? 10 : 1}
              maxLength={128}
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder={
                signup ? "At least 10 characters" : "Enter your password"
              }
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => V(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </label>
        <button disabled={busy} className="dark">
          {signup ? "Create account" : "Sign in"} <ArrowRight />
        </button>
      </form>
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
        Optional GPS pin for delivery. Please also fill in the street address
        and PIN code.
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
}) {
  const [page, setPage] = useState(checkout ? "addresses" : "overview"),
    [selected, select] = useState(customer.defaultId),
    [editing, edit] = useState({}),
    [orders, setOrders] = useState([]),
    [photo, P] = useState(customer.photo);
  const ref = useRef();
  useEffect(() => {
    if (ref.current) ref.current.closest("aside").scrollTop = 0;
  }, [page]);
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
                {o.total.toLocaleString("en-IN")}
              </p>
              {o.lines.map((l) => (
                <small key={l.id}>
                  {l.qty} × {l.name}
                </small>
              ))}
              <p>
                {o.address} – {o.pin}
              </p>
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
          {checkout && address && (
            <>
              <p>Cash on delivery</p>
              <button
                disabled={busy}
                className="dark"
                onClick={() => place(address.id)}
              >
                Place order · {total}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
