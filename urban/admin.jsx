import { Customers, PaymentPolicy } from "./payment-controls";
import { discount } from "./pricing";
import { AdminOrder, Team, DispatchSettings } from "./delivery";
import React, { useState, useEffect } from "react";
import {
  UsersRound,
  Bike,
  LayoutDashboard,
  ShoppingBag,
  Package,
  Mail,
  Settings2,
  LogOut,
  ArrowUpRight,
  Plus,
  Search,
  Trash2,
  Pencil,
  RefreshCw,
  IndianRupee,
  Phone,
  Check,
  ArrowRight,
  Store,
  Star,
  Clock3,
} from "lucide-react";
import { Picture, Logo } from "./storefront";
const screens = {
  Overview: LayoutDashboard,
  Products: Package,
  Orders: ShoppingBag,
  Delivery: Bike,
  Customers: UsersRound,
  Enquiries: Mail,
  "Store settings": Settings2,
};
const statuses = [
  "Awaiting payment",
  "Payment review",
  "Placed",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
];
const progress = ["New", "In progress", "Resolved"];
const time = (d) =>
  new Date(d).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const money = (n) => "₹" + n.toLocaleString("en-IN");
function Pill({ value }) {
  return <span className={"pill " + value.split(" ")[0]}>{value}</span>;
}
function ListTools({ q, Q, filter, F, opts, page }) {
  return (
    <div className="row filters">
      <label>
        <Search />
        <input
          placeholder={"Search " + page.toLowerCase()}
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      </label>
      <select
        aria-label="Filter"
        value={filter}
        onChange={(e) => F(e.target.value)}
      >
        {["All", ...opts].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </div>
  );
}
function Performance({ orders, go, F }) {
  const day = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
  });
  const now = Date.now();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now - (6 - i) * 86400000);
    return {
      date: day.format(d),
      name: d.toLocaleDateString("en-IN", {
        weekday: "short",
        timeZone: "Asia/Kolkata",
      }),
      value: 0,
    };
  });
  for (const o of orders)
    if (["Placed", "Packed", "Shipped", "Delivered"].includes(o.status)) {
      const d = days.find(
        (d) => d.date === day.format(new Date(o.paidAt || o.date)),
      );
      if (d) d.value += o.total;
    }
  const peak = Math.max(1, ...days.map((d) => d.value));
  const active = ["Placed", "Packed", "Shipped"];
  return (
    <section className="performance">
      <div className="panel week">
        <div className="row">
          <h3>Order value</h3>
          <small>Last 7 days</small>
        </div>
        <strong>{money(days.reduce((n, d) => n + d.value, 0))}</strong>
        <div className="bars">
          {days.map((d) => (
            <div
              key={d.date}
              title={d.date + " · " + money(d.value)}
              aria-label={d.date + " · " + money(d.value)}
            >
              <span>
                <i style={{ height: (100 * d.value) / peak + "%" }} />
              </span>
              {d.name}
            </div>
          ))}
        </div>
      </div>
      <div className="panel pending">
        <h3>Orders in progress</h3>
        {active.map((v, i) => (
          <button
            key={v}
            onClick={() => {
              go("Orders");
              F(v);
            }}
          >
            <i />
            {["To pack", "Ready to ship", "On the way"][i]}
            <strong>{orders.filter((o) => o.status === v).length}</strong>
            <ArrowUpRight />
          </button>
        ))}
      </div>
    </section>
  );
}
function VerificationStatus({ api }) {
  const [v, set] = useState(null);
  useEffect(() => {
    api("admin/verification")
      .then(set)
      .catch(() => set({ failed: true }));
  }, []);
  return (
    <div className="verifyconfig">
      <h3>Customer verification</h3>
      {!v ? (
        "Checking configuration…"
      ) : v.failed ? (
        "Could not load status."
      ) : v.preview ? (
        "Demo mode · Codes appear only in the server terminal."
      ) : (
        <>
          <div className="row">
            Email · Resend <b>{v.email ? "Configured" : "Setup needed"}</b>
          </div>
          <div className="row">
            SMS · Twilio Verify <b>{v.phone ? "Configured" : "Setup needed"}</b>
          </div>
          {(!v.email || !v.phone) && (
            <small>
              Set provider credentials in urban/.env and restart the server. See
              README for details.
            </small>
          )}
        </>
      )}
    </div>
  );
}

export default function Admin({
  products,
  orders,
  riders,
  tickets,
  settings,
  admin,
  open,
  submit,
  api,
  run,
  load,
  busy,
  error,
  logout,
}) {
  const [page, set] = useState("Overview"),
    [q, Q] = useState(""),
    [filter, F] = useState("All"),
    [message, notify] = useState("");
  const reviews = orders.filter((o) => o.status === "Payment review").length;
  const unread = tickets.filter((t) => t.status === "New").length;
  function go(v) {
    Q("");
    F("All");
    notify("");
    set(v);
    window.scrollTo(0, 0);
  }
  function change(path, data, msg, after) {
    run(async () => {
      await api("admin/" + path, data);
      await load();
      if (
        path === "payment" &&
        data.action === "approve" &&
        filter === "Payment review"
      ) {
        F("All");
        Q(data.id);
      }
      after?.();
      notify(msg);
    });
  }
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => notify(""), 3200);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (!admin) return;
    const t = setInterval(() => {
      if (!document.hidden && !busy) load().catch(() => {});
    }, 30000);
    return () => clearInterval(t);
  }, [admin, busy]);
  if (!admin)
    return (
      <div className="auth">
        <form className="panel" onSubmit={submit("login", () => {})}>
          <Logo />
          <h2>Store admin</h2>
          <label>
            Admin password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error}
          <button className="dark" disabled={busy}>
            Sign in <ArrowRight />
          </button>
          <a href="#">Back to store</a>
        </form>
      </div>
    );
  const metrics = [
    [
      IndianRupee,
      "Delivered sales",
      money(
        orders.reduce(
          (n, o) => n + (o.status === "Delivered" ? o.total : 0),
          0,
        ),
      ),
      "Orders",
      "Delivered",
    ],
    [
      ShoppingBag,
      "Confirmed orders",
      orders.filter((o) =>
        ["Placed", "Packed", "Shipped", "Delivered"].includes(o.status),
      ).length,
      "Orders",
    ],
    [Package, "Products", products.length, "Products"],
    [Mail, "New enquiries", unread, "Enquiries", "New"],
  ];
  const low = products
    .filter((p) => p.stock <= 5)
    .sort((a, b) => a.stock - b.stock);
  const rows = (
    page === "Products" ? products : page === "Orders" ? orders : tickets
  ).filter(
    (p) =>
      (filter === "All" ||
        (page === "Products"
          ? filter === "Low stock"
            ? p.stock <= 5
            : filter === "Top sellers"
              ? p.featured
              : p.category === filter
          : p.status === filter)) &&
      [
        p.name,
        p.category,
        p.phone,
        p.email,
        p.message,
        p.id,
        p.address,
        p.reference,
        ...(["Placed", "Packed", "Shipped"].includes(p.status)
          ? [p.riderId, riders.find((r) => r.id === p.riderId)?.name]
          : []),
        ...(p.lines || []).map((l) => l.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <div className="dashboard">
      <div className="sidebar">
        <Logo />
        <div className="adminnav">
          {Object.entries(screens).map(([s, Icon]) => (
            <button
              key={s}
              onClick={() => go(s)}
              className={page === s ? "selected" : ""}
            >
              <Icon />
              <span>
                {s === "Store settings" ? (
                  <>
                    <span className="wide">Store </span>Settings
                  </>
                ) : s === "Customers" ? (
                  <>
                    <span className="wide">Customers</span>
                    <span className="shortCustomers">Users</span>
                  </>
                ) : (
                  s
                )}
              </span>
              {s === "Orders" && reviews > 0 && <b>{reviews}</b>}
              {s === "Enquiries" && unread > 0 && <b>{unread}</b>}
            </button>
          ))}
        </div>
        <div className="sideend">
          <a href="#">
            <Store />
            View shop
          </a>
          <button onClick={logout}>
            <LogOut />
            Sign out
          </button>
        </div>
      </div>
      <main className="work">
        <div className="row dashhead">
          <div>
            <small>Store management</small>
            <h2>{page}</h2>
          </div>
          <div className="tools">
            <button
              aria-label="Refresh"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await load();
                  notify("Up to date");
                })
              }
            >
              <RefreshCw />
            </button>
            {["Products", "Overview"].includes(page) && (
              <button className="dark" onClick={() => open("Add product")}>
                <Plus />
                Add product
              </button>
            )}
          </div>
        </div>
        {error}
        {message && (
          <div className="toast" role="status">
            <Check />
            {message}
          </div>
        )}
        {page === "Overview" && !settings.upi && (
          <button className="setupLink" onClick={() => go("Store settings")}>
            Set up your UPI ID for prepaid checkout <ArrowUpRight />
          </button>
        )}
        {page === "Overview" && reviews > 0 && (
          <button
            className="setupLink"
            onClick={() => {
              go("Orders");
              F("Payment review");
            }}
          >
            UPI payments awaiting review · {reviews}
            <ArrowUpRight />
          </button>
        )}
        {page === "Overview" ? (
          <>
            <div className="metrics">
              {metrics.map(([Icon, title, value, screen, filter]) => (
                <button
                  key={title}
                  className="panel"
                  onClick={() => {
                    go(screen);
                    if (filter) F(filter);
                  }}
                >
                  <Icon />
                  <small>{title}</small>
                  <strong>{value}</strong>
                  <ArrowUpRight />
                </button>
              ))}
            </div>
            <Performance {...{ orders, go, F }} />
            <div className="split">
              {[
                [
                  "Recent orders",
                  "Orders",
                  orders,
                  "Orders will appear here after checkout.",
                ],
                [
                  "Latest enquiries",
                  "Enquiries",
                  tickets,
                  "Customer messages will appear here.",
                ],
                [
                  "Low stock",
                  "Products",
                  low,
                  "No items with five or fewer units.",
                ],
              ].map(([title, screen, items, blank]) => (
                <section className="panel" key={title}>
                  <div className="row">
                    <h3>{title}</h3>
                    <button
                      className="accent"
                      onClick={() => {
                        go(screen);
                        if (screen === "Products") F("Low stock");
                      }}
                    >
                      View all <ArrowUpRight />
                    </button>
                  </div>
                  {!items.length && <p className="muted">{blank}</p>}
                  {items.slice(0, 4).map((o) => (
                    <button
                      className="summary"
                      key={o.id}
                      onClick={() => {
                        if (o.image) open("Edit product", o);
                        else {
                          go(screen);
                          Q(o.id);
                        }
                      }}
                    >
                      {o.image && <Picture p={o} />}
                      <span>
                        {o.name}
                        <small>
                          {o.image
                            ? o.category
                            : o.message || o.status + " · #" + o.id}
                        </small>
                      </span>
                      {o.image ? (
                        <Pill value={o.stock + " left"} />
                      ) : o.total ? (
                        money(o.total)
                      ) : (
                        <Pill value={o.status} />
                      )}
                    </button>
                  ))}
                </section>
              ))}
            </div>
          </>
        ) : page === "Customers" ? (
          <Customers {...{ api, settings, q, Q, change, busy }} />
        ) : page === "Delivery" ? (
          <Team
            {...{ riders, orders, busy, change }}
            showJobs={(id) => {
              go("Orders");
              Q(id);
            }}
          />
        ) : page === "Store settings" ? (
          <div className="settingsGroup">
            <PaymentPolicy {...{ settings, change, busy, go }} />
            <form
              className="panel settings"
              onSubmit={submit("admin/settings", () =>
                notify("Store details saved"),
              )}
            >
              <DispatchSettings settings={settings} />
              <VerificationStatus api={api} />
              <h3>Contact & store information</h3>
              <p>
                Customers see these details in the footer, contact page and
                store assistant.
              </p>
              <label>
                Store email
                <input
                  type="email"
                  name="email"
                  maxLength="150"
                  placeholder="Email for customer enquiries"
                  defaultValue={settings.email}
                />
              </label>
              <label>
                Phone number
                <input
                  type="tel"
                  name="phone"
                  maxLength="25"
                  defaultValue={settings.phone}
                />
              </label>
              <label>
                Store address
                <textarea
                  required
                  name="address"
                  maxLength="300"
                  defaultValue={settings.address}
                />
              </label>
              <label>
                Opening hours
                <input
                  required
                  name="hours"
                  maxLength="120"
                  defaultValue={settings.hours}
                />
              </label>
              <label>
                Returns & cancellations
                <textarea
                  required
                  name="returns"
                  maxLength="1500"
                  defaultValue={settings.returns}
                />
              </label>
              <button disabled={busy} className="dark">
                Save changes
              </button>
            </form>
          </div>
        ) : (
          <>
            <ListTools
              {...{
                page,
                q,
                Q,
                filter,
                F,
                opts:
                  page === "Products"
                    ? [
                        "Low stock",
                        "Top sellers",
                        ...new Set(products.map((p) => p.category)),
                      ]
                    : page === "Orders"
                      ? statuses
                      : progress,
              }}
            />
            {!rows.length && (
              <div className="panel muted">
                No matching {page.toLowerCase()}.
              </div>
            )}
            {page === "Products" ? (
              <section className="panel inventory">
                {rows.map((p) => (
                  <div className="itemrow" key={p.id}>
                    <Picture p={p} />
                    <button
                      className="productlink"
                      onClick={() => open("Edit product", p)}
                    >
                      {p.name}
                      <small>
                        {p.category}
                        {p.featured && <Star />}
                      </small>
                    </button>
                    <strong>
                      {money(p.price)}
                      {p.price < p.mrp && (
                        <small className="percent">
                          {discount(p.mrp, p.price)}% off
                        </small>
                      )}
                    </strong>
                    <Pill
                      value={p.stock ? p.stock + " in stock" : "Sold out"}
                    />
                    <button
                      aria-label={"Edit " + p.name}
                      onClick={() => open("Edit product", p)}
                    >
                      <Pencil />
                    </button>
                    <button
                      aria-label={"Remove " + p.name}
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Remove " + p.name + " from the shop?"))
                          change("remove", { id: p.id }, "Product removed");
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
              </section>
            ) : (
              rows.map((o) =>
                o.lines ? (
                  <AdminOrder
                    showProfile={(id) => {
                      go("Customers");
                      Q(id);
                    }}
                    key={o.id}
                    {...{ o, riders, api, run, busy, change, settings, go }}
                  />
                ) : (
                  <section key={o.id} className="panel entry">
                    <div className="row">
                      <h3>{o.name}</h3>
                      <Pill value={o.status} />
                    </div>
                    <small>
                      <Clock3 />
                      {time(o.date)} · {o.source || "Contact"} · #{o.id}
                    </small>
                    <p className="message">{o.message}</p>
                    <div className="row entryfoot">
                      <a href={"tel:" + o.phone}>
                        <Phone />
                        {o.phone}
                      </a>
                      {o.email && (
                        <a href={"mailto:" + o.email}>
                          <Mail />
                          {o.email}
                        </a>
                      )}
                      <select
                        aria-label="Status"
                        disabled={busy}
                        value={o.status}
                        onChange={(e) => {
                          const status = e.target.value;

                          change(
                            "enquiry",
                            { id: o.id, status },
                            "Status updated",
                          );
                        }}
                      >
                        {progress.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </div>
                  </section>
                ),
              )
            )}
          </>
        )}
      </main>
    </div>
  );
}
