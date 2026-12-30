require("dotenv").config({ quiet: true });
const express = require("express"),
  fs = require("node:fs"),
  crypto = require("node:crypto"),
  session = require("express-session");
const app = express(),
  id = () => crypto.randomBytes(16).toString("hex"),
  dir = ".private";
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
function secret(k) {
  let f = dir + "/" + k;
  if (!fs.existsSync(f)) fs.writeFileSync(f, id(), { mode: 0o600 });
  return fs.readFileSync(f, "utf8").trim();
}
const key = process.env.ADMIN_PASSWORD || secret("admin-key"),
  initial = { products: require("./catalog"), orders: [] };
let transact, deliveryFor;
function check(ok, msg = "Please check your details", status = 400) {
  if (!ok) throw Object.assign(new Error(msg), { codeHttp: status });
}
async function init() {
  let pool;
  if (process.env.DEMO === "1") {
    console.log("Using isolated demo storage");
    const file = dir + "/demo.json";
    transact = async (fn, write = false) => {
      let state = fs.existsSync(file)
          ? JSON.parse(fs.readFileSync(file))
          : structuredClone(initial),
        out = fn(state);
      if (write) {
        fs.writeFileSync(file + ".tmp", JSON.stringify(state));
        fs.renameSync(file + ".tmp", file);
      }
      return out;
    };
  } else {
    const env = process.env;
    if (!env.DB_NAME || !env.DB_USER) throw Error("Configure .env first");
    pool = require("mysql2/promise").createPool({
      host: env.DB_HOST || "127.0.0.1",
      port: +env.DB_PORT || 3306,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME,
      connectionLimit: 5,
    });
    await pool.query(
      "CREATE TABLE IF NOT EXISTS urban_shop_v1 (id INT PRIMARY KEY, payload LONGTEXT NOT NULL) ENGINE=InnoDB",
    );
    await pool.execute("INSERT IGNORE INTO urban_shop_v1 VALUES (1,?)", [
      JSON.stringify(initial),
    ]);
    transact = async (fn, write = false) => {
      const c = await pool.getConnection();
      try {
        await c.beginTransaction();
        const [[row]] = await c.query(
          "SELECT payload FROM urban_shop_v1 WHERE id=1" +
            (write ? " FOR UPDATE" : ""),
        );
        const state = JSON.parse(row.payload),
          result = fn(state);
        if (write)
          await c.execute("UPDATE urban_shop_v1 SET payload=? WHERE id=1", [
            JSON.stringify(state),
          ]);
        await c.commit();
        return result;
      } catch (e) {
        await c.rollback();
        throw e;
      } finally {
        c.release();
      }
    };
  }
  await transact(require("./collection"), true);
  deliveryFor = await require("./customers")(pool, api, transact);
  app.use((e, r, res, next) =>
    res.status(e.codeHttp || 500).json({
      error: e.codeHttp ? e.message : "Request failed. Please retry.",
    }),
  );
  app.listen(+process.env.PORT || 3100, "127.0.0.1", () =>
    console.log(
      "Open http://127.0.0.1:" +
        (process.env.PORT || 3100) +
        " | Admin: /#admin",
    ),
  );
}
app.use((req, res, next) => {
  res.set(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  );
  res.set("X-Content-Type-Options", "nosniff");
  if (
    !["GET", "HEAD"].includes(req.method) &&
    req.get("origin") !== "http://" + req.get("host")
  )
    return res.sendStatus(403);
  next();
});
app.use(express.static("public"), express.json({ limit: "3mb" }));
app.use(
  "/api",
  session({
    name: "urban.sid",
    secret: secret("session"),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "strict", maxAge: 28800000 },
  }),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
);
const api = (method, path, fn) =>
  app[method]("/api/" + path, async (req, res) => {
    if (path.startsWith("admin"))
      check(req.session.admin, "Sign in again", 401);
    res.json(await fn(req.body || {}, req));
  });
let fails = [];
api("post", "login", async ({ password }, req) => {
  fails = fails.filter((t) => Date.now() - t < 60000);
  check(fails.length < 10, "Try again in a minute", 429);
  const hash = (s) => crypto.createHash("sha256").update(String(s)).digest();
  if (!crypto.timingSafeEqual(hash(password), hash(key))) {
    fails.push(Date.now());
    check(false, "Incorrect password", 401);
  }
  await new Promise((ok, no) =>
    req.session.regenerate((e) => (e ? no(e) : ok())),
  );
  req.session.admin = true;
  return true;
});
api("post", "logout", (_, r) => {
  r.session.destroy(() => {});
  return true;
});
api("get", "shop", (_, r) =>
  transact((s) => {
    const sales = new Map();
    for (const o of s.orders)
      if (o.status !== "Cancelled")
        for (const l of o.lines)
          sales.set(l.id, (sales.get(l.id) || 0) + l.qty);
    const top = s.products
      .filter((p) => p.featured && p.stock)
      .sort(
        (a, b) =>
          (sales.get(b.id) || 0) - (sales.get(a.id) || 0) ||
          Number(a.id.startsWith("range-")) - Number(b.id.startsWith("range-")),
      )
      .map((p) => p.id);
    return {
      verification: require("./otp").channels(),
      products: s.products,
      settings: s.settings,
      top,
      admin: !!r.session.admin,
    };
  }),
);
api("get", "admin/enquiries", () => transact((s) => s.enquiries));
const emailOK = (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
api("post", "admin/settings", (b) =>
  transact((s) => {
    const email = field(b.email, 150, 0),
      phone = field(b.phone, 25, 0);
    check(emailOK(email), "Enter a valid email address");
    check(
      !phone ||
        (/^\+?[\d ()-]+$/.test(phone) &&
          /^\d{7,15}$/.test(phone.replace(/\D/g, ""))),
      "Enter a valid phone number",
    );
    s.settings = {
      address: field(b.address, 300),
      hours: field(b.hours, 120),
      returns: field(b.returns, 1500),
      phone,
      email,
    };
    return true;
  }, true),
);
const requests = new Map();
api("post", "enquiry", (b, req) => {
  const now = Date.now();
  for (let [ip, values] of requests)
    if (values.at(-1) < now - 60000) requests.delete(ip);
  const recent = (requests.get(req.ip) || []).filter((t) => now - t < 60000);
  check(
    recent.length < 8,
    "Please wait a minute before sending another enquiry.",
    429,
  );
  requests.set(req.ip, [...recent, now]);
  const email = field(b.email, 150, 0),
    phone = field(b.phone, 10);
  check(
    emailOK(email) && /^[6-9]\d{9}$/.test(phone),
    "Check your email and 10-digit mobile number.",
  );
  const ticket = {
    id: id().slice(0, 12).toUpperCase(),
    date: new Date(),
    name: field(b.name, 80, 2),
    phone,
    email,
    message: field(b.message, 1200, 3),
    source: ["Chat", "Product"].includes(b.source) ? b.source : "Contact",
    status: "New",
  };
  return transact((s) => {
    s.enquiries.unshift(ticket);
    return { id: ticket.id };
  }, true);
});
api("post", "admin/enquiry", (b) =>
  transact((s) => {
    const t = s.enquiries.find((t) => t.id === b.id);
    check(t && ["New", "In progress", "Resolved"].includes(b.status));
    t.status = b.status;
    return true;
  }, true),
);
api("get", "admin/orders", () => transact((s) => s.orders));
function field(v, max, min = 1) {
  check(
    typeof v === "string" && v.trim().length >= min && v.trim().length <= max,
  );
  return v.trim();
}
api("post", "admin/product", (b) =>
  transact((s) => {
    let old = s.products.find((p) => p.id === b.id);
    check(!b.id || old, "Item no longer available");
    let { price, mrp, stock, image } = b;
    check(
      [price, mrp, stock].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1000000,
      ) &&
        price > 0 &&
        mrp >= price,
      "Check price, MRP and stock",
    );
    let p = {
      id: old?.id || id(),
      name: field(b.name, 90),
      description: field(b.description, 1500),
      category: field(b.category, 35),
      price,
      mrp,
      stock,
      featured: b.featured === true,
    };
    if (/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(image)) {
      const bytes = Buffer.from(image.split(",")[1], "base64");
      check(bytes[0] === 255 && bytes[1] === 216);
      fs.mkdirSync("public/uploads", { recursive: true });
      p.rect = null;
      p.image = "/uploads/" + id() + ".jpg";
      fs.writeFileSync("public" + p.image, bytes);
    } else {
      check(old && old.image === image, "Choose a product photo");
      p.image = image;
    }
    if (old) Object.assign(old, p);
    else s.products.unshift(p);
    return true;
  }, true),
);
api("post", "admin/remove", (b) =>
  transact((s) => {
    s.products = s.products.filter((p) => p.id !== b.id);
    return true;
  }, true),
);
api("post", "admin/status", (b) =>
  transact((s) => {
    const o = s.orders.find((o) => o.id === b.id);
    check(
      o &&
        ["Placed", "Packed", "Shipped", "Delivered", "Cancelled"].includes(
          b.status,
        ) &&
        !["Delivered", "Cancelled"].includes(o.status),
    );
    if (b.status === "Cancelled")
      for (let line of o.lines) {
        let p = s.products.find((p) => p.id === line.id);
        if (p) p.stock += line.qty;
      }
    o.status = b.status;
    return true;
  }, true),
);
api("post", "order", async (b, req) => {
  const delivery = await deliveryFor(req, b.addressId);
  check(
    b.payment === undefined || b.payment === "cod",
    "Only cash on delivery is available.",
  );
  const { items } = b;
  return transact((s) => {
    check(Array.isArray(items) && items.length && items.length <= 100);
    let lines = items.map(({ id, qty, price }) => {
      let p = s.products.find((x) => x.id === id);
      check(
        p &&
          price === p.price &&
          Number.isInteger(qty) &&
          qty > 0 &&
          qty <= p.stock,
        "Price or stock changed. Refresh your bag.",
      );
      p.stock -= qty;
      return { id, name: p.name, price, qty };
    });
    let subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0),
      total = subtotal + (subtotal < 999 ? 59 : 0);
    let o = {
      id: id().slice(0, 12).toUpperCase(),
      date: new Date(),
      ...delivery,
      lines,
      total,
      payment: "cod",
      status: "Placed",
    };
    s.orders.unshift(o);
    return { id: o.id, total };
  }, true);
});
api("post", "track", (b) =>
  transact((s) => {
    const o = s.orders.find(
      (o) => o.id === String(b.id).trim().toUpperCase() && o.phone === b.phone,
    );
    check(o, "Order not found. Check the order ID and phone number.", 404);
    return { id: o.id, status: o.status, total: o.total, lines: o.lines };
  }),
);
init().catch((e) => {
  console.error(e.code || e.message);
  process.exit(1);
});
