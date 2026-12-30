const crypto = require("node:crypto");
const fs = require("node:fs");
const scrypt = require("node:util").promisify(crypto.scrypt);
const id = () => crypto.randomBytes(16).toString("hex");
function requireValue(
  ok,
  message = "Check the details you entered.",
  codeHttp = 400,
) {
  if (!ok) throw Object.assign(new Error(message), { codeHttp });
}
function clean(v, max, min = 1) {
  requireValue(
    typeof v === "string" && v.trim().length >= min && v.trim().length <= max,
  );
  return v.trim();
}
function mobile(v) {
  const n = clean(v, 24)
    .replace(/[ ()-]/g, "")
    .replace(/^(?:\+91|91)(?=[6-9]\d{9}$)/, "");
  requireValue(/^[6-9]\d{9}$/.test(n), "Enter a valid Indian mobile number.");
  return n;
}
function emailAddress(v) {
  const e = clean(v, 190).toLowerCase();
  requireValue(
    /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(e),
    "Enter a valid email address.",
  );
  return e;
}
function photo(v) {
  if (!v) return "";
  requireValue(
    typeof v === "string" &&
      v.length < 160000 &&
      /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(v),
    "Choose a smaller photo.",
  );
  return v;
}
function address(b) {
  const pin = clean(b.pin, 6, 6);
  requireValue(/^[1-9]\d{5}$/.test(pin), "Enter a six-digit PIN code.");
  let location = null;
  if (b.location != null) {
    const { lat, lng } = b.location;
    requireValue(
      Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180,
      "Invalid map pin.",
    );
    location = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
  }
  return {
    id: b.id || id(),
    label: clean(b.label, 32),
    name: clean(b.name, 80, 2),
    phone: mobile(b.phone),
    address: clean(b.address, 350, 8),
    pin,
    location,
  };
}
const duplicate =
  "An account already uses that email or mobile number. Try signing in.";
const stale = "Your account changed. Refresh and try again.";
async function repository(pool) {
  if (pool) {
    await pool.query(`CREATE TABLE IF NOT EXISTS urban_customers_v1 (
 id CHAR(32) PRIMARY KEY, email VARCHAR(190) COLLATE utf8mb4_bin UNIQUE, phone VARCHAR(10) UNIQUE,
 credential VARCHAR(170) NOT NULL, profile LONGTEXT NOT NULL, revision INT NOT NULL DEFAULT 0
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    return {
      async contacts() {
        const [rows] = await pool.query(
          "SELECT id,email,phone,JSON_UNQUOTE(JSON_EXTRACT(profile, '$.name')) AS name FROM urban_customers_v1 ORDER BY name, id",
        );
        return rows;
      },
      async get(key, value) {
        const [[row]] = await pool.execute(
          "SELECT * FROM urban_customers_v1 WHERE " +
            { id: "id", phone: "phone", email: "email" }[key] +
            "=?",
          [value],
        );
        if (row) return { ...row, profile: JSON.parse(row.profile) };
      },
      async insert(user) {
        try {
          await pool.execute(
            "INSERT INTO urban_customers_v1 (id,email,phone,credential,profile) VALUES (?,?,?,?,?)",
            [
              user.id,
              user.email,
              user.phone,
              user.credential,
              JSON.stringify(user.profile),
            ],
          );
        } catch (e) {
          if (e.code === "ER_DUP_ENTRY") requireValue(false, duplicate, 409);
          throw e;
        }
      },
      async update(user) {
        const [result] = await pool.execute(
          "UPDATE urban_customers_v1 SET profile=?, credential=?, revision=revision+1 WHERE id=? AND revision=?",
          [
            JSON.stringify(user.profile),
            user.credential,
            user.id,
            user.revision,
          ],
        );
        requireValue(result.affectedRows === 1, stale, 409);
      },
    };
  }
  const file = ".private/demo-customers.json";
  const read = () =>
    fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  function save(rows) {
    fs.writeFileSync(file + ".tmp", JSON.stringify(rows), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
  }
  return {
    contacts: () =>
      read()
        .map(({ id, email, phone, profile }) => ({
          id,
          email,
          phone,
          name: profile.name,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    get: (key, value) => read().find((u) => u[key] === value),
    insert(user) {
      const rows = read();
      requireValue(
        !rows.some(
          (u) =>
            (user.email && user.email === u.email) ||
            (user.phone && user.phone === u.phone),
        ),
        duplicate,
        409,
      );
      save([...rows, user]);
    },
    update(user) {
      const rows = read(),
        i = rows.findIndex(
          (u) => u.id === user.id && u.revision === user.revision,
        );
      requireValue(i >= 0, stale, 409);
      rows[i] = { ...user, revision: user.revision + 1 };
      save(rows);
    },
  };
}
function view(u) {
  return u ? { id: u.id, email: u.email, phone: u.phone, ...u.profile } : null;
}
const attempts = new Map();
function throttle(ip) {
  const now = Date.now();
  for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
  const bucket = attempts.get(ip) || { count: 0, until: now + 60000 };
  requireValue(
    ++bucket.count <= 15,
    "Too many attempts. Please try again in a minute.",
    429,
  );
  attempts.set(ip, bucket);
}
function derive(password, salt) {
  return scrypt(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
}
function validPassword(p) {
  requireValue(
    typeof p === "string" && p.trim().length >= 10 && p.length <= 128,
    "Use a password of 10–128 characters.",
  );
}
async function credential(password) {
  const salt = id();
  return salt + ":" + (await derive(password, salt)).toString("hex");
}
function sessionVersion(user) {
  return crypto.createHash("sha256").update(user.credential).digest("hex");
}
async function rotate(req, user) {
  await new Promise((ok, fail) =>
    req.session.regenerate((err) => (err ? fail(err) : ok())),
  );
  req.session.customerId = user.id;
  req.session.version = sessionVersion(user);
}
async function accounts(pool, api, transact) {
  const store = await repository(pool);
  const payments = require("./payments");
  payments.register(api, transact, store, requireValue);
  const { tracking, giftFor } = require("./fulfilment");
  const customerView = async (u) => ({
    ...view(u),
    ...(await transact((s) => ({
      gift: giftFor(s, u.id),
      methods: payments.methods(s, u.id),
    }))),
  });
  async function current(req) {
    const user =
      req.session.customerId && (await store.get("id", req.session.customerId));
    requireValue(
      user && req.session.version === sessionVersion(user),
      "Please sign in to continue.",
      401,
    );
    return user;
  }
  const otp = require("./otp").verification();
  api("get", "admin/verification", () => require("./otp").channels());
  api("post", "customer/code", async (b, req) => {
    throttle(req.ip + "|" + req.path);
    requireValue(["signup", "reset"].includes(b.purpose));
    const contacts = {};
    if (b.phone) contacts.phone = mobile(b.phone);
    if (b.email) contacts.email = emailAddress(b.email);
    const entries = Object.entries(contacts);
    requireValue(
      entries.length > 0 && (b.purpose === "signup" || entries.length === 1),
      "Choose an email address or mobile number.",
    );
    let version = null;
    for (const [kind, target] of entries) {
      const u = await store.get(kind, target);
      if (b.purpose === "signup") requireValue(!u, duplicate, 409);
      if (u) version = u.credential;
    }
    req.session.otpSession ??= id();
    return otp.issue({
      purpose: b.purpose,
      contacts,
      session: req.session.otpSession,
      ip: req.ip,
      version,
    });
  });
  api("post", "customer/reset", async (b, req) => {
    throttle(req.ip + "|" + req.path);
    validPassword(b.password);
    const challenge = await otp.consume(b, "reset", req.session.otpSession);
    const [kind, target] = Object.entries(challenge.contacts)[0];
    const u = await store.get(kind, target);
    requireValue(
      u && u.credential === challenge.version,
      "Request a new verification code.",
    );
    u.credential = await credential(b.password);
    await store.update(u);
    await new Promise((ok, fail) =>
      req.session.destroy((err) => (err ? fail(err) : ok())),
    );
    return true;
  });
  api("post", "customer/signup", async (b, req) => {
    throttle(req.ip + "|" + req.path);
    validPassword(b.password);
    const profile = {
      name: clean(b.name, 80, 2),
      photo: photo(b.photo),
      addresses: [],
      defaultId: null,
    };
    const { contacts } = await otp.consume(b, "signup", req.session.otpSession);
    const u = {
      id: id(),
      phone: contacts.phone || null,
      email: contacts.email || null,
      profile,
      credential: await credential(b.password),
      revision: 0,
    };
    await store.insert(u);
    await rotate(req, u);
    return customerView(u);
  });
  api("post", "customer/login", async (b, req) => {
    throttle(req.ip + "|" + req.path);
    const login = clean(b.login, 190),
      email = login.includes("@");
    const u = await store.get(
      email ? "email" : "phone",
      email ? emailAddress(login) : mobile(login),
    );
    requireValue(typeof b.password === "string" && b.password.length <= 128);
    const [salt, hash] = u ? u.credential.split(":") : [id(), "00".repeat(64)];
    const valid = crypto.timingSafeEqual(
      await derive(b.password, salt),
      Buffer.from(hash, "hex"),
    );
    requireValue(
      u && valid,
      "Email, mobile number or password is incorrect.",
      401,
    );
    await rotate(req, u);
    return customerView(u);
  });
  api("get", "customer/me", async (_, req) => {
    if (!req.session.customerId) return null;
    try {
      return customerView(await current(req));
    } catch (err) {
      if (err.codeHttp !== 401) throw err;
      delete req.session.customerId;
      delete req.session.version;
      return null;
    }
  });
  api("get", "customer/orders", async (_, req) => {
    const u = await current(req);
    return transact((s) =>
      s.orders
        .filter((o) => o.customerId === u.id)
        .map((o) => tracking(s, o, true)),
    );
  });
  api("post", "customer/profile", async (b, req) => {
    const u = await current(req);
    u.profile.name = clean(b.name, 80, 2);
    u.profile.photo = photo(b.photo);
    await store.update(u);
    return customerView(u);
  });
  api("post", "customer/address", async (b, req) => {
    const u = await current(req),
      p = u.profile;
    const i = p.addresses.findIndex((a) => a.id === b.id);
    if (b.id || b.action !== "save")
      requireValue(i >= 0, "Address not found.", 404);
    let selected;
    if (b.action === "remove") {
      p.addresses.splice(i, 1);
      if (b.id === p.defaultId) p.defaultId = p.addresses[0]?.id || null;
    } else if (b.action === "default") {
      p.defaultId = b.id;
    } else {
      requireValue(b.action === "save");
      const a = address(b);
      if (i >= 0) p.addresses[i] = a;
      else {
        requireValue(
          p.addresses.length < 50,
          "You can save up to 50 addresses.",
        );
        p.addresses.push(a);
      }
      if (!p.defaultId || b.makeDefault === true) p.defaultId = a.id;
      selected = a.id;
    }
    await store.update(u);
    return { customer: await customerView(u), selected };
  });
  const deliveryFor = async (req, addressId) => {
    const u = await current(req);
    const a = u.profile.addresses.find((a) => a.id === addressId);
    requireValue(a, "Select a saved delivery address.");
    const { name, phone, address, pin, location } = a;
    return { customerId: u.id, name, phone, address, pin, location };
  };
  return { current, deliveryFor };
}
module.exports = accounts;
