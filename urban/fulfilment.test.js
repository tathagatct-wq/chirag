const test = require("node:test");
const assert = require("node:assert/strict");
const {
  advance,
  route,
  shipTime,
  reserve,
  config,
  giftFor,
} = require("./fulfilment");
const clock = (at) => Date.parse("2026-12-30T" + at + ":00+05:30");
test("Shipping follows shop hours in IST including 18:00 and preserves manual control", () => {
  const s = { opensAt: "09:00" };
  assert.equal(shipTime(clock("08:59"), s), null);
  assert.equal(shipTime(clock("09:00"), s), clock("09:30"));
  assert.equal(shipTime(clock("09:29"), { opensAt: "10:00" }), null);
  assert.equal(shipTime(clock("18:00"), s), clock("18:30"));
  assert.equal(shipTime(clock("18:01"), s), null);
  const sunday = Date.parse("2026-12-27T09:00:00+05:30");
  assert.equal(shipTime(sunday, s), null);
  assert.equal(shipTime(sunday, { sunday: "open" }), sunday + 1800000);
  const base = {
    status: "Placed",
    paidAt: clock("09:00"),
    shipAt: clock("09:30"),
  };
  const state = {
    orders: [
      base,
      { ...base, status: "Packed" },
      { ...base, paused: true },
      { ...base, status: "Payment review", paidAt: null },
      { ...base, status: "Cancelled" },
      { ...base, status: "Delivered" },
      { status: "Placed", payment: "cod" },
    ],
  };
  assert.equal(advance(state, clock("09:29")), false);
  assert.equal(advance(state, clock("09:30")), true);
  assert.equal(advance(state, clock("12:00")), false);
  assert.deepEqual(
    state.orders.map((x) => x.status),
    [
      "Shipped",
      "Shipped",
      "Placed",
      "Payment review",
      "Cancelled",
      "Delivered",
      "Placed",
    ],
  );
  assert.equal(state.orders[0].automatic, true);
});
test("Expired payment holds return stock and gift only once", () => {
  const s = {
    settings: config({ upi: "demo@test", payee: "Example" }, {}),
    orders: [],
    products: [{ id: 1, price: 999, stock: 5 }],
    giftClaims: { a: 1 },
  };
  const body = {
    payment: "upi",
    gift: true,
    items: [{ id: 1, price: 999, qty: 1 }],
    total: 900,
  };
  const record = reserve(s, body, { customerId: "a" }, clock("09:00"));
  assert.equal(record.total, 900);
  assert.equal(giftFor(s, "a"), null);
  assert.equal(s.products[0].stock, 4);
  assert.equal(advance(s, clock("09:29")), false);
  assert.equal(advance(s, clock("09:30")), true);
  assert.equal(advance(s, clock("09:31")), false);
  assert.equal(s.products[0].stock, 5);
  assert.equal(giftFor(s, "a"), "claimed");
  assert.throws(() => config({ upi: "bad", payee: "X" }, {}));
});
test("Route providers only receive coordinates and do not invent road times", async (t) => {
  const shop = { lat: "28.68", lng: "77.19" };
  const o = { location: { lat: 28.7, lng: 77.1 }, phone: "secret" };
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(
      String(url),
      "https://routing.example/route/v1/driving/77.19,28.68;77.1,28.7?overview=false",
    );
    return {
      ok: true,
      json: async () => ({
        code: "Ok",
        routes: [{ distance: 13500, duration: 1160 }],
      }),
    };
  });
  assert.deepEqual(await route(shop, o, "https://routing.example"), {
    source: "Road route",
    km: 13.5,
    minutes: 20,
  });
  assert.equal((await route(shop, o, "")).source, "Straight-line estimate");
  await assert.rejects(route(shop, {}), /pin/);
});

test("Automatic dispatch skips paused orders and supports a real handover and a single refund", async () => {
  const routes = {};
  const order = {
    id: "order",
    status: "Placed",
    paidAt: clock("11:00"),
    shipAt: clock("11:30"),
    lines: [{ id: 1, qty: 1 }],
  };
  const shop = { products: [{ id: 1, stock: 0 }], orders: [order], riders: [] };
  require("./fulfilment").register(
    (method, path, fn) => {
      routes[path] = fn;
    },
    (fn) => fn(shop),
    {},
  );
  const change = (path, data) =>
    routes["admin/" + path]({ id: "order", ...data });
  change("pause", { paused: true });
  advance(shop, clock("11:31"));
  assert.equal(order.status, "Placed");
  change("pause", { paused: false });
  advance(shop, clock("11:32"));
  assert.equal(order.status, "Shipped");
  assert.ok(order.automatic);
  change("status", { status: "Packed" });
  advance(shop, clock("12:00"));
  assert.equal(order.status, "Packed");
  change("status", { status: "Shipped" });
  assert.equal(order.automatic, false);
  change("status", { status: "Cancelled" });
  assert.equal(order.refund, "Refund due");
  assert.throws(() => change("status", { status: "Cancelled" }));
  change("refund", {});
  assert.equal(order.refund, "Refund sent");
  assert.throws(() => change("refund", {}));
  assert.equal(shop.products[0].stock, 1);
});

test("COD needs no UPI setup and follows the existing discount and dispatch rules", () => {
  const s = {
    settings: {},
    orders: [],
    products: [{ id: "item", name: "Case", price: 300, stock: 3 }],
    giftClaims: { new: 1 },
    riders: [],
    paymentRules: { mode: "prepaid", customers: { new: "both" } },
  };
  const b = {
    payment: "cod",
    items: [{ id: "item", price: 300, qty: 1 }],
    gift: true,
    total: 260,
  };
  const address = { customerId: "new" };
  assert.throws(
    () => reserve(s, { ...b, payment: "upi" }, address),
    /UPI checkout/,
  );
  assert.throws(
    () => reserve(s, b, { customerId: "other" }),
    /Cash on delivery/,
  );
  assert.throws(() => reserve(s, { ...b, total: 1 }, address), /total changed/);
  const cod = reserve(s, b, address, clock("10:00"));
  assert.equal(cod.total, 260);
  assert.equal(cod.discount, 99);
  assert.equal(cod.shipAt, clock("10:30"));
  assert.equal(cod.expiresAt, undefined);
  assert.equal(cod.paidAt, undefined);
  assert.equal(s.products[0].stock, 2);
  assert.throws(() => reserve(s, b, address), /first order/);
  assert.equal(advance(s, clock("10:29")), false);
  assert.equal(advance(s, clock("10:30")), true);
  assert.equal(s.orders[0].status, "Shipped");
  const routes = {};
  require("./fulfilment").register(
    (method, path, fn) => {
      routes[path] = fn;
    },
    (fn) => fn(s),
    {},
  );
  routes["admin/status"]({ id: cod.id, status: "Cancelled" });
  assert.equal(s.products[0].stock, 3);
  assert.equal(s.orders[0].refund, undefined);
  assert.equal(
    reserve(s, { ...b, total: 359, gift: false }, address, clock("18:30"))
      .shipAt,
    null,
  );
});
