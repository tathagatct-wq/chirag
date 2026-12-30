const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const net = require("node:net");
const crypto = require("node:crypto");
test(
  "customer accounts and delivery addresses stay isolated across sessions",
  { timeout: 20000 },
  async (t) => {
    const cwd = mkdtempSync(join(tmpdir(), "urban-test-"));
    const socket = net.createServer();
    socket.listen(0, "127.0.0.1");
    await once(socket, "listening");
    const port = socket.address().port;
    await new Promise((resolve) => socket.close(resolve));
    const origin = "http://127.0.0.1:" + port;
    const child = spawn(process.execPath, [join(__dirname, "server.js")], {
      cwd,
      env: {
        ...process.env,
        NODE_ENV: "test",
        OTP_PREVIEW: "1",
        ADMIN_PASSWORD: "test-admin",
        OSRM_BASE_URL: "",
        DEMO: "1",
        PORT: String(port),
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    t.after(async () => {
      if (child.exitCode === null) {
        const exit = once(child, "exit");
        child.kill();
        await exit;
      }
      rmSync(cwd, { recursive: true, force: true });
    });
    await new Promise((ready, fail) => {
      child.stdout.on("data", (chunk) => {
        if (chunk.toString().includes("Open http")) ready();
      });
      child.on("exit", () => fail(Error("Server did not start")));
    });
    function browser() {
      let cookie = "";
      return async (path, data, status = 200) => {
        const response = await fetch(origin + "/api/" + path, {
          method: data ? "POST" : "GET",
          headers: { origin, cookie, "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (response.headers.has("set-cookie"))
          cookie = response.headers.get("set-cookie").split(";")[0];
        const result = await response.json();
        assert.equal(response.status, status, JSON.stringify(result));
        return result;
      };
    }
    const codes = {};
    child.stdout.on("data", (chunk) => {
      for (const m of chunk
        .toString()
        .matchAll(/DEMO OTP\] (signup|reset) (email|phone) (\d{6})/g))
        codes[m[2]] = m[3];
    });
    async function challenge(send, purpose, contacts) {
      const r = await send("customer/code", { purpose, ...contacts });
      assert.equal(r.preview, true);
      assert.equal(r.code, undefined);
      await new Promise((resolve) => setTimeout(resolve, 25));
      return { token: r.token, codes: { ...codes } };
    }
    const a = browser(),
      b = browser();
    const password = crypto.randomBytes(15).toString("hex"),
      email = "customer@example.org",
      phone = "9000000001";
    await a("order", {}, 401);
    await a("customer/signup", { name: "Example", password }, 400);
    await a("customer/signup", { email, name: "Example", password }, 400);
    const verify = await challenge(a, "signup", { email });
    await b("customer/signup", { ...verify, name: "Example", password }, 400);
    await a(
      "customer/signup",
      { ...verify, codes: { email: "invalid" }, name: "Example", password },
      400,
    );
    const me = await a("customer/signup", {
      ...verify,
      name: "Example",
      password,
      phone,
    });
    assert.equal(me.phone, null);
    assert.ok(!("credential" in me));
    await b(
      "customer/code",
      { purpose: "signup", email: email.toUpperCase() },
      409,
    );
    const other = await b("customer/signup", {
      ...(await challenge(b, "signup", { phone })),
      name: "Other",
      password,
    });
    assert.notEqual(me.id, other.id);
    await b("admin/orders", undefined, 401);
    const address = {
      action: "save",
      name: "Sample User",
      label: "Home",
      address: "Sample Street, New Delhi",
      phone,
      pin: "110001",
      location: { lat: 28.6, lng: 77.2 },
    };
    await a(
      "customer/address",
      { ...address, location: { lat: 95, lng: 77 } },
      400,
    );
    const { selected } = await a("customer/address", address);
    const second = await a("customer/address", {
      ...address,
      label: "Work",
      makeDefault: true,
    });
    assert.equal(second.customer.addresses.length, 2);
    assert.equal(second.customer.defaultId, second.selected);
    assert.deepEqual((await b("customer/me")).addresses, []);
    await b("customer/address", { action: "remove", id: selected }, 404);
    const [product] = (await a("shop")).products;
    const order = {
      addressId: selected,
      items: [{ id: product.id, price: product.price, qty: 1 }],
      address: "Ignored address",
    };
    await b("order", order, 400);
    await a("order", { ...order, payment: "online" }, 400);
    await a("order", { ...order, payment: "cod" }, 400);
    const admin = browser();
    await admin("login", { password: "test-admin" });
    const shop = (await admin("shop")).settings;
    assert.equal(me.gift, "available");
    const checkout = {
      ...order,
      total: product.price - 99 + (product.price < 999 ? 59 : 0),
      payment: "upi",
      gift: true,
    };
    await a("order", checkout, 409);
    await admin("admin/settings", {
      ...shop,
      upi: "shop@test",
      payee: "Demo shop",
      lat: "28.65",
      lng: "77.15",
    });
    assert.equal((await a("shop")).settings.upi, undefined);
    await a("order", checkout, 409);
    await a("customer/claim", {});
    assert.equal((await a("customer/me")).gift, "claimed");
    await a("order", { ...checkout, total: 1 }, 409);
    const first = await a("order", checkout);
    assert.equal(first.status, "Awaiting payment");
    assert.equal(first.discount, 99);
    await a("order", checkout, 409);
    await b("customer/payment", { id: first.id, action: "cancel" }, 404);
    await a("customer/payment", { id: first.id, action: "cancel" });
    assert.equal((await a("customer/me")).gift, "claimed");
    assert.equal((await a("shop")).products[0].stock, product.stock);
    const { id } = await a("order", checkout);
    await admin("admin/status", { id, status: "Shipped" }, 409);
    const reference = "123456789012";
    await a("customer/payment", { id, reference: "123" }, 400);
    const review = await a("customer/payment", { id, reference });
    assert.equal(review.status, "Payment review");
    await a("customer/payment", { id, reference }, 409);
    await admin("admin/status", { id, status: "Shipped" }, 409);
    await b(
      "admin/payment",
      { id, reference, amount: checkout.total, action: "approve" },
      401,
    );
    await admin("admin/payment", {
      id,
      reference,
      amount: checkout.total,
      action: "approve",
    });
    await admin(
      "admin/payment",
      { id, reference, amount: checkout.total, action: "approve" },
      409,
    );
    await a("customer/claim", {}, 409);
    await a("order", checkout, 409);
    await admin("admin/rider", { name: "Test partner", phone: "9000000005" });
    const [partner] = await admin("admin/riders");
    await admin("admin/assign", { id, riderId: partner.id });
    await admin("admin/rider", { id: partner.id, action: "delete" }, 409);
    const eta = await admin("admin/route", { id });
    assert.ok(eta.km > 0 && eta.at > Date.now());
    await admin("admin/eta", { id, at: Date.now() + 3600000 });
    await b("track", { id, phone: "9000000999" }, 404);
    const track = await b("track", { id, phone });
    assert.equal(track.rider.phone, partner.phone);
    assert.equal(
      (await a("customer/active")).orders[0].rider.name,
      partner.name,
    );
    assert.deepEqual((await b("customer/active")).orders, []);
    assert.ok(track.eta);
    for (const key of [
      "address",
      "pin",
      "reference",
      "location",
      "customerId",
      "upi",
      "payee",
      "phone",
    ])
      assert.equal(track[key], undefined);
    await admin("admin/rider", {
      id: partner.id,
      name: "Updated name",
      phone: "9000000005",
      available: false,
    });
    assert.equal((await a("track", { id })).rider.name, "Updated name");
    await admin("admin/status", { id, status: "Shipped" });
    await admin("admin/status", { id, status: "Delivered" });
    assert.equal((await a("track", { id })).rider, null);
    assert.deepEqual((await a("customer/active")).orders, []);
    await admin("admin/rider", { id: partner.id, action: "delete" });
    assert.deepEqual(await admin("admin/riders"), []);
    const next = await a("order", {
      ...checkout,
      gift: false,
      total: checkout.total + 99,
    });
    await a("customer/payment", { id: next.id, reference }, 409);
    await a("customer/payment", { id: next.id, reference: "000000000001" });
    await admin("admin/payment", {
      id: next.id,
      action: "reject",
      reference: "000000000001",
    });
    assert.equal((await a("shop")).products[0].stock, product.stock - 1);
    // Payment permissions use the authenticated profile and never the submitted phone.
    await a("admin/customers", undefined, 401);
    await a(
      "admin/payments",
      { scope: "store", mode: "both", revision: 0 },
      401,
    );
    const listed = await admin("admin/customers");
    assert.equal(listed.people.length, 2);
    assert.equal(listed.codDefault, false);
    assert.deepEqual(Object.keys(listed.people[0]).sort(), [
      "cod",
      "email",
      "id",
      "name",
      "phone",
      "rule",
    ]);
    const cod = { ...order, total: checkout.total + 99, payment: "cod" };
    const profile = (id, mode, revision) => ({
      scope: "customer",
      id,
      mode,
      revision,
    });
    await admin("admin/payments", profile(other.id, "invalid", 0), 400);
    await admin("admin/payments", profile("0".repeat(32), "both", 0), 404);
    await admin("admin/payments", profile(other.id, "both", 0));
    await admin(
      "admin/payments",
      { scope: "store", mode: "both", revision: 0 },
      409,
    );
    await a(
      "order",
      { ...cod, customerId: other.id, methods: { cod: true } },
      400,
    );
    assert.deepEqual((await b("customer/me")).methods, {
      upi: true,
      cod: true,
    });
    assert.deepEqual((await a("customer/active")).methods, {
      upi: true,
      cod: false,
    });
    assert.equal((await a("shop")).settings.paymentRules, undefined);
    await admin("admin/payments", {
      scope: "store",
      mode: "both",
      revision: 1,
    });
    await admin("admin/payments", profile(me.id, "prepaid", 2));
    await a("order", cod, 400);
    await admin("admin/payments", profile(me.id, "inherit", 3));
    const cash = await a("order", cod);
    assert.equal(cash.status, "Placed");
    assert.equal(cash.paidAt, undefined);
    assert.equal(cash.upi, undefined);
    assert.equal(cash.payment, "cod");
    await a(
      "customer/payment",
      { id: cash.id, reference: "123456789099" },
      409,
    );
    await admin("admin/payments", {
      scope: "everyone",
      mode: "prepaid",
      revision: 4,
    });
    assert.equal((await admin("admin/customers")).exceptionCount, 0);
    assert.equal((await b("customer/me")).methods.cod, false);
    assert.equal((await a("track", { id: cash.id })).payment, "cod");
    await a("order", cod, 400);
    await admin("admin/status", { id: cash.id, status: "Shipped" });
    await admin("admin/status", { id: cash.id, status: "Delivered" }, 400);
    await admin("admin/status", {
      id: cash.id,
      status: "Delivered",
      cashCollected: cash.total,
    });
    assert.ok((await a("track", { id: cash.id })).cashCollectedAt);
    await a("customer/address", { action: "remove", id: selected });
    assert.deepEqual(await b("customer/orders"), []);
    const record = (await a("customer/orders")).find((o) => o.id === id);
    assert.equal(record.address, address.address);
    assert.deepEqual(record.location, address.location);
    await a("logout", {});
    await a("customer/orders", undefined, 401);
    await a("customer/login", { login: email, password: "incorrect" }, 401);
    assert.equal(
      (await a("customer/login", { login: email, password })).id,
      me.id,
    );
    await b("logout", {});
    assert.equal(
      (await b("customer/login", { login: "+91 " + phone, password })).id,
      other.id,
    );
    const c = browser(),
      newPassword = crypto.randomBytes(16).toString("hex");
    const reset = await challenge(c, "reset", { email });
    await c("customer/signup", { ...reset, name: "Example", password }, 400);
    await c("customer/reset", { ...reset, password: newPassword });
    await c("customer/reset", { ...reset, password }, 400);
    await a("customer/orders", undefined, 401);
    await c("customer/login", { login: email, password }, 401);
    assert.equal(
      (await c("customer/login", { login: email, password: newPassword })).id,
      me.id,
    );
    const d = browser(),
      pair = { email: "dual@example.org", phone: "9000000002" };
    const both = await challenge(d, "signup", pair);
    await d(
      "customer/signup",
      { ...both, codes: { email: both.codes.email }, name: "Dual", password },
      400,
    );
    const dual = await d("customer/signup", {
      ...both,
      name: "Dual",
      password,
    });
    assert.equal(dual.phone, pair.phone);
    assert.equal(dual.email, pair.email);
  },
);
