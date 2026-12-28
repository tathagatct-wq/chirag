import { MapLink } from "./account";
import React, { useState, useEffect } from "react";
import {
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
  Enquiries: Mail,
  "Store settings": Settings2,
};
const statuses = ["Placed", "Packed", "Shipped", "Delivered", "Cancelled"];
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
export default function Admin({
  products,
  orders,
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
  const unread = tickets.filter((t) => t.status === "New").length;
  function go(v) {
    Q("");
    F("All");
    notify("");
    set(v);
    window.scrollTo(0, 0);
  }
  function change(path, data, msg) {
    run(async () => {
      await api("admin/" + path, data);
      await load();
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
    [ShoppingBag, "Orders", orders.length, "Orders"],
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
                ) : (
                  s
                )}
              </span>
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
                          {o.image ? o.category : o.message || "#" + o.id}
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
        ) : page === "Store settings" ? (
          <form
            className="panel settings"
            onSubmit={submit("admin/settings", () =>
              notify("Store details saved"),
            )}
          >
            <h3>Contact & store information</h3>
            <p>
              Customers see these details in the footer, contact page and store
              assistant.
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
                    <strong>{money(p.price)}</strong>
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
              rows.map((o) => (
                <section key={o.id} className="panel entry">
                  <div className="row">
                    <h3>{o.name}</h3>
                    <Pill value={o.status} />
                  </div>
                  <small>
                    <Clock3 />
                    {time(o.date)} · {o.source || "COD"} · #{o.id}
                  </small>
                  {o.lines ? (
                    <>
                      <p>
                        {o.address} – {o.pin}
                      </p>
                      <MapLink point={o.location} />
                      {o.lines.map((l) => (
                        <div className="row" key={l.id}>
                          {l.qty} × {l.name}
                          <span>{money(l.price * l.qty)}</span>
                        </div>
                      ))}
                      <h3>Total · {money(o.total)}</h3>
                    </>
                  ) : (
                    <p className="message">{o.message}</p>
                  )}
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
                      disabled={busy || statuses.indexOf(o.status) > 2}
                      value={o.status}
                      onChange={(e) => {
                        const status = e.target.value;
                        if (!o.lines || confirm("Mark order " + status + "?"))
                          change(
                            o.lines ? "status" : "enquiry",
                            { id: o.id, status },
                            "Status updated",
                          );
                      }}
                    >
                      {(o.lines ? statuses : progress).map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                </section>
              ))
            )}
          </>
        )}
      </main>
    </div>
  );
}
