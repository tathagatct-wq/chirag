import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  Heart,
  ShoppingBag,
  ArrowRight,
  MapPin,
  Truck,
  X,
  Plus,
  Minus,
  Package,
  Trash2,
  SlidersHorizontal,
  AudioLines,
  ChevronRight,
  Check,
  ShieldCheck,
} from "lucide-react";
const money = (n) => "₹" + n.toLocaleString("en-IN");
async function api(path, data) {
  let r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  let value = await r.json();
  if (!r.ok) throw Error(value.error);
  return value;
}
function saved(key, initial) {
  let [v, set] = state(() => JSON.parse(localStorage.getItem(key)) || initial);
  effect(() => localStorage.setItem(key, JSON.stringify(v)), [v]);
  return [v, set];
}
const empty = { name: "", description: "", category: "", image: "" };
function Store() {
  const [products, P] = state([]),
    [admin, A] = state(false),
    [orders, O] = state([]),
    [hash, H] = state(location.hash),
    [modal, M] = state(""),
    [item, I] = state(empty),
    [q, Q] = state(""),
    [cat, C] = state("All"),
    [sort, S] = state("Featured"),
    [bag, B] = saved("bag", {}),
    [likes, L] = saved("saved", []),
    [result, R] = state(null),
    [busy, W] = state(false),
    [err, E] = state("");
  let back = hash === "#admin",
    status = ["Placed", "Packed", "Shipped", "Delivered", "Cancelled"];
  async function load() {
    let v = await api("shop");
    P(v.products);
    A(v.admin);
    if (v.admin && location.hash === "#admin") O(await api("admin/orders"));
  }
  function open(m = "", p = empty) {
    E("");
    I(p);
    M(m);
  }
  effect(() => {
    window.onhashchange = () => {
      open();
      H(location.hash);
      window.scrollTo(0, 0);
    };
    load().catch((e) => E(e.message));
  }, [hash]);
  effect(() => {
    document.body.style.overflow = modal ? "hidden" : "";
    window.onkeydown = (e) => {
      if (e.key === "Escape") open();
    };
  }, [modal]);
  async function run(fn) {
    if (busy) return;
    W(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e.message);
    } finally {
      W(false);
    }
  }
  const cats = [...new Set(products.map((p) => p.category))],
    lines = products.filter((p) => bag[p.id]),
    count = lines.reduce((n, p) => n + bag[p.id], 0),
    sum = lines.reduce((n, p) => n + p.price * bag[p.id], 0),
    fee = sum >= 999 ? 0 : 59;
  const list = products.filter(
    (p) =>
      (cat === "All" ||
        cat === p.category ||
        (cat === "Saved" && likes.includes(p.id))) &&
      (p.name + " " + p.category)
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  if (sort !== "Featured")
    list.sort((a, b) => (a.price - b.price) * (sort === "Price ↑" ? 1 : -1));
  function browse(c) {
    C(c);
    Q("");
    open();
    requestAnimationFrame(() =>
      document
        .querySelector("#catalog")
        ?.scrollIntoView({ behavior: "smooth" }),
    );
  }
  function add(p, n = 1) {
    B({ ...bag, [p.id]: Math.max(0, Math.min(p.stock, (bag[p.id] || 0) + n)) });
    open("Your bag");
  }
  function details(p) {
    open("Product details", p);
  }
  function action(p) {
    return (
      <button
        disabled={!p.stock || bag[p.id] >= p.stock}
        className="dark"
        onClick={() => add(p)}
      >
        <ShoppingBag />
        {!p.stock
          ? "Sold out"
          : bag[p.id] >= p.stock
            ? "All units in bag"
            : "Add to bag"}
      </button>
    );
  }
  function price(p) {
    return (
      <strong>
        {money(p.price)} <del>{money(p.mrp)}</del>
      </strong>
    );
  }
  function submit(path, done) {
    return (e) => {
      e.preventDefault();
      let form = new FormData(e.currentTarget);
      run(async () => {
        let d = Object.fromEntries(form);
        if (path === "order")
          d.items = lines.map((p) => ({
            id: p.id,
            price: p.price,
            qty: bag[p.id],
          }));
        if (path === "admin/product") {
          d.id = item.id;
          d.image = item.image;
          for (let k of ["price", "mrp", "stock"]) d[k] = Number(d[k]);
          if (d.file.size) {
            let bitmap = await createImageBitmap(d.file),
              canvas = document.createElement("canvas"),
              scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
            canvas.width = bitmap.width * scale;
            canvas.height = bitmap.height * scale;
            let ctx = canvas.getContext("2d");
            ctx.fillStyle = "white";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            d.image = canvas.toDataURL("image/jpeg", 0.87);
          }
          delete d.file;
        }
        let out = await api(path, d);
        done(out);
        await load();
      });
    };
  }
  const phone = (
    <input
      required
      name="phone"
      placeholder="Mobile number"
      inputMode="numeric"
      pattern="[6-9][0-9]{9}"
      maxLength="10"
    />
  );
  const logo = (
    <a
      href="#"
      className="logo"
      onClick={() => {
        C("All");
        Q("");
        window.scrollTo(0, 0);
      }}
    >
      <AudioLines />
      urban<span>mobile</span>
    </a>
  );
  const error = err && <p role="alert">{err}</p>;
  return (
    <>
      <div className="strip">
        <div className="wrap row">
          <small>
            <MapPin /> Karol Bagh, New Delhi
          </small>
          <small>
            <Truck /> Free delivery on orders ₹999+
          </small>
          <button onClick={() => open("Track order")}>
            <Package /> Track order
          </button>
        </div>
      </div>
      <header className="wrap row">
        {logo}
        {!back ? (
          <>
            <label className="search">
              <Search />
              <input
                placeholder="Search for accessories..."
                value={q}
                onChange={(e) => {
                  Q(e.target.value);
                  C("All");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter")
                    document.querySelector("#catalog").scrollIntoView();
                }}
              />
              {q && (
                <button onClick={() => Q("")}>
                  <X />
                </button>
              )}
            </label>
            <div className="flex">
              <button aria-label="Wishlist" onClick={() => browse("Saved")}>
                <Heart fill={likes.length ? "#ff6335" : "none"} />
              </button>
              <button onClick={() => open("Your bag")}>
                <ShoppingBag /> Bag <b>{count}</b>
              </button>
            </div>
          </>
        ) : (
          <a href="#">Back to store</a>
        )}
      </header>
      <main className="wrap">
        {!modal && error}
        {back ? (
          !admin ? (
            <form className="login" onSubmit={submit("login", () => {})}>
              <h2>Store admin</h2>
              <input
                name="password"
                type="password"
                placeholder="Admin password"
                required
              />
              <button className="dark" disabled={busy}>
                Sign in
              </button>
            </form>
          ) : (
            <>
              <div className="row">
                <h2>Store admin</h2>
                <button
                  onClick={() =>
                    run(async () => {
                      await api("logout", {});
                      A(false);
                      O([]);
                    })
                  }
                >
                  Sign out
                </button>
              </div>
              <nav>
                {["Products", "Orders"].map((v, i) => (
                  <button
                    className={(cat === "Orders") === !!i ? "active" : ""}
                    onClick={() => {
                      C(v);
                      load().catch((e) => E(e.message));
                    }}
                    key={v}
                  >
                    {v} ({i ? orders.length : products.length})
                  </button>
                ))}
              </nav>
              {cat === "Orders" ? (
                <>
                  {!orders.length && <p>No orders yet.</p>}
                  {orders.map((o) => (
                    <article className="order" key={o.id}>
                      <div className="row">
                        <strong>
                          #{o.id} · {money(o.total)}
                        </strong>
                        <select
                          disabled={busy || status.indexOf(o.status) > 2}
                          value={o.status}
                          onChange={(e) => {
                            let value = e.target.value;
                            if (confirm("Mark order " + value + "?"))
                              run(async () => {
                                await api("admin/status", {
                                  id: o.id,
                                  status: value,
                                });
                                await load();
                              });
                          }}
                        >
                          {status.map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </div>
                      <p>
                        {new Date(o.date).toLocaleString()} · Cash on delivery
                      </p>
                      {o.lines.map((l) => (
                        <div key={l.id}>
                          {l.qty} × {l.name}
                        </div>
                      ))}
                      <p>
                        {o.name} · {o.phone}
                        <br />
                        {o.address} – {o.pin}
                      </p>
                    </article>
                  ))}
                </>
              ) : (
                <>
                  <button className="dark" onClick={() => open("Add product")}>
                    <Plus /> Add product
                  </button>
                  {products.map((p) => (
                    <div className="line" key={p.id}>
                      <img src={p.image} />
                      <div>
                        {p.name}
                        <small>
                          {money(p.price)} · {p.stock} in stock
                        </small>
                      </div>
                      <button onClick={() => open("Edit product", p)}>
                        Edit
                      </button>
                      <button
                        aria-label="Remove"
                        onClick={() => {
                          if (confirm("Remove " + p.name + "?"))
                            run(async () => {
                              await api("admin/remove", { id: p.id });
                              await load();
                            });
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </>
              )}
            </>
          )
        ) : (
          <>
            {!q &&
              cat === "All" &&
              products.some(
                (p) =>
                  p.id === "2" && p.name.startsWith("Sonic Pro") && p.stock,
              ) && (
                <section className="hero">
                  <div className="tag">SONIC PRO HEADPHONES</div>
                  <h1>
                    Big sound.
                    <br />
                    Zero wires.
                  </h1>
                  <p>
                    Wireless freedom from{" "}
                    {money(products.find((p) => p.id === "2").price)}
                  </p>
                  <button
                    className="dark"
                    onClick={() => details(products.find((p) => p.id === "2"))}
                  >
                    Shop now <ArrowRight />
                  </button>
                </section>
              )}
            <section id="catalog">
              <div className="row">
                <h2>
                  {q
                    ? "Search results"
                    : cat === "All"
                      ? "Shop accessories"
                      : cat}
                </h2>
                <label className="sort">
                  <SlidersHorizontal />
                  <select
                    aria-label="Sort"
                    value={sort}
                    onChange={(e) => S(e.target.value)}
                  >
                    <option>Featured</option>
                    <option>Price ↑</option>
                    <option>Price ↓</option>
                  </select>
                </label>
              </div>
              <nav>
                {["All", ...cats].map((c) => (
                  <button
                    key={c}
                    className={cat === c ? "active" : ""}
                    onClick={() => browse(c)}
                  >
                    {c === "All" ? "All products" : c}
                  </button>
                ))}
              </nav>
              {!list.length && (
                <div className="blank">
                  <p>
                    {cat === "Saved"
                      ? "Tap a heart to save an accessory."
                      : "No matching products."}
                  </p>
                  <button className="dark" onClick={() => browse("All")}>
                    Shop all products
                  </button>
                </div>
              )}
              <div className="grid">
                {list.map((p) => (
                  <article className="card" key={p.id}>
                    <div className="photo">
                      <button className="pic" onClick={() => details(p)}>
                        <img src={p.image} alt={p.name} />
                      </button>
                      {p.price < p.mrp && (
                        <em>
                          {Math.round(100 - (100 * p.price) / p.mrp)}% OFF
                        </em>
                      )}
                      <button
                        className="heart"
                        aria-label="Save item"
                        onClick={() =>
                          L(
                            likes.includes(p.id)
                              ? likes.filter((x) => x !== p.id)
                              : [...likes, p.id],
                          )
                        }
                      >
                        <Heart
                          fill={likes.includes(p.id) ? "#ff6536" : "none"}
                        />
                      </button>
                    </div>
                    <small>{p.category}</small>
                    <button className="name" onClick={() => details(p)}>
                      {p.name}
                    </button>
                    <div className="row">
                      {price(p)}
                      <button
                        aria-label="Quick add"
                        className="quick"
                        disabled={!p.stock || bag[p.id] >= p.stock}
                        onClick={() => add(p)}
                      >
                        {p.stock ? <Plus /> : "Sold out"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
      <footer>
        <div className="wrap row">
          {logo}
          <small>Karol Bagh, New Delhi</small>
          <button onClick={() => open("Track order")}>Track order</button>
          <a href="#admin">Admin panel</a>
        </div>
      </footer>
      {modal && (
        <div
          className="shade"
          onClick={(e) => {
            if (e.target === e.currentTarget) open();
          }}
        >
          <aside role="dialog" aria-label={modal}>
            <div className="row">
              <h2>{modal}</h2>
              <button aria-label="Close" onClick={() => open()}>
                <X />
              </button>
            </div>
            {modal === "Product details" && (
              <>
                <div className="photo">
                  <img src={item.image} />
                </div>
                <h2>{item.name}</h2>
                {price(item)}
                <p>{item.description}</p>
                <p>{item.stock} in stock</p>
                {action(item)}
              </>
            )}
            {modal === "Your bag" && !count && (
              <div className="blank">
                <ShoppingBag />
                <p>Your bag is empty.</p>
                <button
                  className="dark"
                  onClick={() => {
                    open();
                    location.hash = "";
                  }}
                >
                  Continue shopping
                </button>
              </div>
            )}
            {["Your bag", "Checkout"].includes(modal) && !!count && (
              <>
                {lines.map((p) => (
                  <div key={p.id} className="line">
                    <img src={p.image} />
                    <div>
                      {p.name}
                      {modal === "Your bag" ? (
                        <div className="qty">
                          <button onClick={() => add(p, -1)}>
                            <Minus />
                          </button>
                          {bag[p.id]}
                          <button
                            disabled={bag[p.id] >= p.stock}
                            onClick={() => add(p)}
                          >
                            <Plus />
                          </button>
                          <button onClick={() => B({ ...bag, [p.id]: 0 })}>
                            <Trash2 />
                          </button>
                        </div>
                      ) : (
                        <small>Qty {bag[p.id]}</small>
                      )}
                    </div>
                    {money(p.price * bag[p.id])}
                  </div>
                ))}
                <p className="row">
                  Delivery <span>{fee ? money(fee) : "Free"}</span>
                </p>
                <h3 className="row">
                  Total <span>{money(sum + fee)}</span>
                </h3>
                {modal === "Your bag" ? (
                  <button className="dark" onClick={() => open("Checkout")}>
                    Checkout <ArrowRight />
                  </button>
                ) : (
                  <form
                    onSubmit={submit("order", (v) => {
                      B({});
                      R(v);
                      open("Order placed");
                    })}
                  >
                    <input
                      required
                      name="name"
                      placeholder="Full name"
                      minLength="2"
                    />
                    {phone}
                    <textarea
                      required
                      name="address"
                      minLength="8"
                      placeholder="House, street, city and state"
                    />
                    <input
                      name="pin"
                      required
                      placeholder="PIN code"
                      pattern="[1-9][0-9]{5}"
                      inputMode="numeric"
                    />
                    <strong>Cash on delivery</strong>
                    <button disabled={busy} className="dark">
                      Place order · {money(sum + fee)}
                    </button>
                  </form>
                )}
              </>
            )}
            {modal === "Track order" && (
              <form
                onSubmit={submit("track", (v) => {
                  R(v);
                  open("Order status");
                })}
              >
                <input name="id" placeholder="Order ID" required />
                {phone}
                <button className="dark" disabled={busy}>
                  Track order
                </button>
              </form>
            )}
            {["Order placed", "Order status"].includes(modal) && (
              <>
                <Check />
                <h3>{result.status || "Thanks for your order!"}</h3>
                <p>
                  Order ID <strong>{result.id}</strong>
                </p>
                <p>Keep this ID to track your order with your mobile number.</p>
                {result.lines?.map((l) => (
                  <p key={l.id}>
                    {l.name} × {l.qty}
                  </p>
                ))}
                <strong>{money(result.total)} · Cash on delivery</strong>
              </>
            )}
            {modal.endsWith("product") && (
              <form onSubmit={submit("admin/product", () => open())}>
                {["name", "category", "price", "mrp", "stock"].map((k) => (
                  <label key={k}>
                    {k === "mrp" ? "MRP (₹)" : k}
                    <input
                      required
                      name={k}
                      defaultValue={item[k]}
                      list={k === "category" ? "categories" : undefined}
                      type={
                        ["name", "category"].includes(k) ? "text" : "number"
                      }
                      min="0"
                    />
                  </label>
                ))}
                <datalist id="categories">
                  {cats.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </datalist>
                <textarea
                  required
                  name="description"
                  defaultValue={item.description}
                  placeholder="Description"
                />
                <label>
                  Product photo
                  <input
                    type="file"
                    required={!item.id}
                    accept="image/*"
                    name="file"
                  />
                </label>
                <button className="dark" disabled={busy}>
                  Save product
                </button>
              </form>
            )}
            {error}
          </aside>
        </div>
      )}
    </>
  );
}
createRoot(document.querySelector("#root")).render(<Store />);
