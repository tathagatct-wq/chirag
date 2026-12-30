import { Pricing, discount } from "./pricing";
import { Auth, Account } from "./account";
import { ActiveOrders, Welcome, GiftChoice, OrderView } from "./order";
import Admin from "./admin";
import {
  Header,
  paymentCopy,
  Hero,
  Slider,
  Picture,
  Bottom,
  Contact,
  Chat,
} from "./storefront";
import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  Heart,
  ShoppingBag,
  ArrowRight,
  X,
  Plus,
  Minus,
  Trash2,
  SlidersHorizontal,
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
  if (!r.ok) throw Object.assign(Error(value.error), { status: r.status });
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
    [customer, setCustomer] = state(null),
    [orders, O] = state([]),
    [riders, setRiders] = state([]),
    [useGift, setUseGift] = state(true),
    [tickets, T] = state([]),
    [settings, Settings] = state(null),
    [verification, setVerification] = state({}),
    [top, Top] = state([]),
    [search, setSearch] = state(""),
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
  let back = hash === "#admin";
  async function load() {
    let [v, me] = await Promise.all([api("shop"), api("customer/me")]);
    setCustomer(me);
    Settings(v.settings);
    setVerification(v.verification);
    Top(v.top);
    P(v.products);
    A(v.admin);
    if (!v.admin) {
      setRiders([]);
      O([]);
      T([]);
    }
    if (v.admin && location.hash === "#admin") {
      const [orders, tickets, team] = await Promise.all([
        api("admin/orders"),
        api("admin/enquiries"),
        api("admin/riders"),
      ]);
      setRiders(team);
      O(orders);
      T(tickets);
    }
  }
  function open(m = "", p = empty) {
    E("");
    if (m === "Search") setSearch("");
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
    const panel = document.querySelector("aside");
    for (const el of document.querySelector("#root").children)
      if (!el.classList.contains("shade")) el.inert = !!modal;
    if (panel && !panel.contains(document.activeElement))
      panel.querySelector("button")?.focus();
    panel?.scrollTo(0, 0);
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
      if (e.status === 401 && customer && !back) {
        setCustomer(null);
        open("Sign in", { checkout: modal === "Checkout" });
      }
      E(e.message);
    } finally {
      W(false);
    }
  }
  const cats = [...new Set(products.map((p) => p.category))],
    lines = products.filter((p) => bag[p.id]),
    count = lines.reduce((n, p) => n + bag[p.id], 0),
    sum = lines.reduce((n, p) => n + p.price * bag[p.id], 0),
    fee = sum >= 999 ? 0 : 59,
    applied = customer?.gift === "claimed" && useGift,
    giftAmount = applied ? Math.min(99, sum) : 0,
    total = sum + fee - giftAmount;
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
        {money(p.price)} {p.mrp > p.price && <del>{money(p.mrp)}</del>}
      </strong>
    );
  }
  function submit(path, done) {
    return (e) => {
      e.preventDefault();
      let form = new FormData(e.currentTarget);
      run(async () => {
        let d = Object.fromEntries(form);
        if (path === "admin/product") {
          d.featured = d.featured === "on";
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
  function place(addressId, payment) {
    run(async () => {
      const order = await api("order", {
        addressId,
        payment,
        gift: applied,
        total,
        items: lines.map((p) => ({ id: p.id, price: p.price, qty: bag[p.id] })),
      }).catch(async (e) => {
        if (e.status === 400 || e.status === 409) await load();
        throw e;
      });
      B({});
      R(order);
      open("Order status");
      await load();
    });
  }
  function signout() {
    run(async () => {
      await api("logout", {});
      setCustomer(null);
      A(false);
      setRiders([]);
      O([]);
      T([]);
      B({});
      L([]);
      R(null);
      open();
    });
  }
  function claim() {
    run(async () => {
      const data = await api("customer/claim", {});
      setCustomer((v) => ({ ...v, ...data }));
      setUseGift(true);
    });
  }
  const welcomeProps = { customer, claim, open, busy, browse };
  const methods = customer?.methods || {
    cod: !!settings?.codDefault,
    upi: !!(settings?.upiReady || settings?.upi),
  };
  const paymentInfo = paymentCopy(methods);
  const accountProps = {
    welcome: <Welcome {...welcomeProps} compact />,
    methods,
    track: (o) => {
      R(o);
      open("Order status");
    },
    customer,
    setCustomer,
    api,
    run,
    busy,
    clear: () => E(""),
    logout: signout,
  };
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
  function home() {
    open();
    C("All");
    Q("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function jump(id) {
    open();
    C("All");
    Q("");
    requestAnimationFrame(() =>
      (
        document.getElementById(id) || document.getElementById("catalog")
      )?.scrollIntoView({ behavior: "smooth" }),
    );
  }
  const card = (p) => (
    <article className="card" key={p.id}>
      <div className="photo">
        <button className="pic" onClick={() => details(p)}>
          <Picture p={p} />
        </button>
        {p.price < p.mrp && <em>{discount(p.mrp, p.price)}% OFF</em>}
        <button
          className="heart"
          aria-label={"Save " + p.name}
          aria-pressed={likes.includes(p.id)}
          onClick={() =>
            L(
              likes.includes(p.id)
                ? likes.filter((x) => x !== p.id)
                : [...likes, p.id],
            )
          }
        >
          <Heart fill={likes.includes(p.id) ? "currentColor" : "none"} />
        </button>
      </div>
      <small>{p.category}</small>
      <button className="name" onClick={() => details(p)}>
        {p.name}
      </button>
      <div className="row">
        {price(p)}
        <button
          aria-label={"Add " + p.name}
          className="quick"
          disabled={!p.stock || bag[p.id] >= p.stock}
          onClick={() => add(p)}
        >
          {p.stock ? <ShoppingBag /> : "Sold out"}
        </button>
      </div>
    </article>
  );
  const error = err && <p role="alert">{err}</p>;
  const picks = top
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean);
  if (!settings)
    return (
      <div className="blank">
        {error || "Opening store…"}
        {err && <button onClick={() => run(load)}>Retry</button>}
      </div>
    );
  return (
    <>
      {back ? (
        <Admin
          {...{
            settings,
            products,
            admin,
            orders,
            riders,
            tickets,
            open,
            submit,
            run,
            api,
            load,
            busy,
            error: !modal && error,
            logout: () =>
              run(async () => {
                await api("logout", {});
                A(false);
                setRiders([]);
                O([]);
                T([]);
              }),
          }}
        />
      ) : (
        <>
          <Header
            {...{
              open,
              home,
              browse,
              count,
              likes,
              cats,
              settings,
              jump,
              customer,
            }}
          />
          <main>
            {!modal && error}
            {(!modal || modal === "Checkout") && customer && (
              <ActiveOrders
                key={customer.id}
                {...{ customer, setCustomer, api, run, busy }}
                checkout={modal === "Checkout"}
                track={accountProps.track}
              />
            )}
            {!q && cat === "All" && (
              <>
                <Hero browse={browse} />
                <Welcome {...welcomeProps} />
                <Slider
                  items={picks}
                  card={card}
                  browse={browse}
                  blocked={!!modal}
                />
              </>
            )}
            <section className="wrap" id="catalog">
              <div className="row">
                <h2>
                  {q
                    ? "Search results"
                    : cat === "All"
                      ? "Shop all products"
                      : cat === "Saved"
                        ? "Wishlist"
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
              {q && (
                <button className="clearq" onClick={() => browse("All")}>
                  {q}
                  <X />
                </button>
              )}
              <nav className="categorynav">
                {["All", ...cats].map((c) => (
                  <button
                    key={c}
                    className={cat === c ? "active" : ""}
                    onClick={() => browse(c)}
                  >
                    {c !== "All" && (
                      <Picture p={products.find((p) => p.category === c)} />
                    )}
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
              <div className="grid">{list.map(card)}</div>
            </section>
          </main>
          <Bottom {...{ settings, open, browse, home, jump, paymentInfo }} />
          <Chat
            {...{ settings, open, products, home, browse, count, paymentInfo }}
          />
        </>
      )}
      {modal && (
        <div
          className={modal === "Sign in" ? "shade signshade" : "shade"}
          onClick={(e) => {
            if (e.target === e.currentTarget) open();
          }}
        >
          <aside key={modal} role="dialog" aria-modal="true" aria-label={modal}>
            <div className="row">
              <h2>{modal === "Sign in" ? "Welcome" : modal}</h2>
              <button aria-label="Close" onClick={() => open()}>
                <X />
              </button>
            </div>
            {modal === "Sign in" && (
              <Auth
                verification={verification}
                signupFirst={!!item.signup}
                {...accountProps}
                checkout={item.checkout}
                onSuccess={(me) => {
                  setUseGift(true);
                  setCustomer(me);
                  A(false);
                  setRiders([]);
                  O([]);
                  T([]);
                  open(item.checkout ? "Checkout" : "My account");
                }}
              />
            )}
            {modal === "My account" && customer && (
              <Account {...accountProps} />
            )}
            {modal === "Search" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  C("All");
                  Q(search.trim());
                  open();
                  requestAnimationFrame(() =>
                    document.getElementById("catalog").scrollIntoView(),
                  );
                }}
              >
                <input
                  autoFocus
                  value={search}
                  placeholder="Search products or categories"
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button className="dark">
                  Search <Search />
                </button>
                {products
                  .filter((p) =>
                    (p.name + " " + p.category)
                      .toLowerCase()
                      .includes(search.toLowerCase().trim()),
                  )
                  .slice(0, 6)
                  .map((p) => (
                    <button
                      type="button"
                      className="summary"
                      key={p.id}
                      onClick={() => details(p)}
                    >
                      <Picture p={p} />
                      <span>{p.name}</span>
                      {money(p.price)}
                    </button>
                  ))}
              </form>
            )}
            {modal === "About us" && (
              <>
                <p>
                  Urban Mobile Accessories is a neighbourhood tech store serving
                  mobile users and gadget enthusiasts. From phone cases and
                  charging cables to wireless audio and pocket gadgets, we help
                  you find the right fit for your device.
                </p>
                <Contact settings={settings} />
                <button className="dark" onClick={() => open("Contact us")}>
                  Contact our team
                </button>
              </>
            )}
            {modal === "Shipping & payment" && (
              <p>
                {paymentInfo.answer}{" "}
                {methods.upi &&
                  "We confirm UPI orders after checking the payment."}{" "}
                Delivery costs ₹59 for orders below ₹999 before gift discounts
                and is free from ₹999. Save the order ID shown after checkout to
                track your order.
              </p>
            )}
            {modal === "Privacy" && (
              <p>
                We store account identifiers, your profile photo if added and
                saved delivery addresses. A location pin is optional. When
                included in an order it stays with that order, even after you
                change your address. The shop may use a map or routing provider
                to calculate delivery times using your pin. We keep payment
                references for verification. We store the contact details and
                messages you submit to respond to enquiries. Order details,
                including the delivery address, are stored to fulfil and track
                orders. This browser stores your bag and wishlist. Contact the
                store to request a correction or deletion.
              </p>
            )}
            {modal === "Returns & cancellations" && (
              <>
                <p>{settings.returns}</p>
                <button className="dark" onClick={() => open("Contact us")}>
                  Contact us
                </button>
              </>
            )}
            {["Contact us", "Send enquiry"].includes(modal) && (
              <>
                {modal === "Contact us" && <Contact settings={settings} />}
                <form
                  onSubmit={submit("enquiry", (v) => {
                    R(v);
                    open("Enquiry received");
                  })}
                >
                  <input
                    type="hidden"
                    name="source"
                    value={item.source || "Contact"}
                  />
                  <label>
                    Your name
                    <input
                      required
                      name="name"
                      minLength="2"
                      maxLength="80"
                      placeholder="Full name"
                    />
                  </label>
                  <label>Mobile number{phone}</label>
                  <label>
                    Email (optional)
                    <input
                      type="email"
                      name="email"
                      maxLength="150"
                      placeholder="you@example.com"
                    />
                  </label>
                  <label>
                    Message
                    <textarea
                      required
                      minLength="3"
                      maxLength="1200"
                      name="message"
                      placeholder="How can we help?"
                      defaultValue={item.message}
                    />
                  </label>
                  <small>
                    Our team will use these details to respond to your enquiry.
                  </small>
                  <button disabled={busy} className="dark">
                    Send enquiry <ArrowRight />
                  </button>
                </form>
              </>
            )}
            {modal === "Enquiry received" && (
              <>
                <h3>Thanks for getting in touch.</h3>
                <p>
                  Your message has been saved for our store team. Reference #
                  {result.id}
                </p>
                <button className="dark" onClick={() => open()}>
                  Done
                </button>
              </>
            )}
            {modal === "Product details" && (
              <>
                <div className="photo">
                  <Picture p={item} />
                </div>
                <h2>{item.name}</h2>
                {price(item)}{" "}
                {item.price < item.mrp && (
                  <span className="deal">
                    {discount(item.mrp, item.price)}% OFF · Save{" "}
                    {money(item.mrp - item.price)}
                  </span>
                )}
                <p>{item.description}</p>
                <p>{item.stock} in stock</p>
                {action(item)}
                <button
                  className="ask"
                  onClick={() =>
                    open("Send enquiry", {
                      source: "Product",
                      message: "I have a question about " + item.name + ": ",
                    })
                  }
                >
                  Ask about this product <ArrowRight />
                </button>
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
                    <Picture p={p} />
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
                {lines.some((p) => p.mrp > p.price) && (
                  <p className="savingrow">
                    You save{" "}
                    {money(
                      lines.reduce(
                        (a, p) => a + (p.mrp - p.price) * bag[p.id],
                        0,
                      ),
                    )}{" "}
                    on these items
                  </p>
                )}
                <GiftChoice
                  {...{ customer, claim, busy }}
                  enabled={applied}
                  setEnabled={setUseGift}
                  amount={giftAmount}
                />
                {giftAmount > 0 && (
                  <p className="row">
                    <b>Welcome gift</b>
                    <b className="accent">−{money(giftAmount)}</b>
                  </p>
                )}
                <p className="row">
                  Delivery <span>{fee ? money(fee) : "Free"}</span>
                </p>
                <h3 className="row">
                  Total <span>{money(total)}</span>
                </h3>
                {modal === "Your bag" ? (
                  <button
                    className="dark"
                    onClick={() =>
                      open(customer ? "Checkout" : "Sign in", {
                        checkout: true,
                      })
                    }
                  >
                    Checkout <ArrowRight />
                  </button>
                ) : customer ? (
                  <Account
                    {...accountProps}
                    checkout
                    place={place}
                    total={money(total)}
                  />
                ) : (
                  <button
                    className="dark"
                    onClick={() => open("Sign in", { checkout: true })}
                  >
                    Sign in to checkout
                  </button>
                )}
              </>
            )}
            {modal === "Track order" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  run(async () => {
                    const v = await api("track", data);
                    R(v);
                    open("Order status", { phone: data.phone });
                  });
                }}
              >
                <input name="id" placeholder="Order ID" required />
                {phone}
                <button className="dark" disabled={busy}>
                  Track order
                </button>
              </form>
            )}
            {modal === "Order status" && result && (
              <OrderView
                key={result.id}
                initial={result}
                phone={item.phone}
                {...{ api, busy, run, load, settings, open }}
              />
            )}
            {modal.endsWith("product") && (
              <form onSubmit={submit("admin/product", () => open())}>
                {item.image && (
                  <div className="preview">
                    <Picture p={item} />
                  </div>
                )}
                <label className="checkbox">
                  <input
                    type="checkbox"
                    name="featured"
                    defaultChecked={item.featured}
                  />{" "}
                  Show in Top Selling Products
                </label>
                {["name", "category", "stock"].map((k) => (
                  <label key={k}>
                    {k === "name"
                      ? "Product name"
                      : k === "category"
                        ? "Category"
                        : "Stock quantity"}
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
                <Pricing item={item} />
                <datalist id="categories">
                  {cats.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </datalist>
                <textarea
                  required
                  name="description"
                  maxLength="1500"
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
