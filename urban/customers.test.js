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
    await a("order", order);
    await a("customer/address", { action: "remove", id: selected });
    assert.deepEqual(await b("customer/orders"), []);
    const [record] = await a("customer/orders");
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
