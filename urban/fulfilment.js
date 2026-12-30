const { methods } = require("./payments");
const { randomBytes } = require("node:crypto");
const id = () => randomBytes(8).toString("hex").toUpperCase();
const minute = 60000;
const pending = (o) =>
  ["Awaiting payment", "Payment review"].includes(o.status);
const active = (o) => ["Placed", "Packed", "Shipped"].includes(o.status);
function check(
  ok,
  message = "Check your details and try again.",
  codeHttp = 400,
) {
  if (!ok) throw Object.assign(Error(message), { codeHttp });
}
function config(b, prev) {
  const text = (key) => String(b[key] ?? prev[key] ?? "").trim();
  const upi = text("upi"),
    payee = text("payee"),
    opensAt = text("opensAt") || "09:00";
  check(
    (!upi && !payee) ||
      (/^[a-zA-Z0-9._-]{2,128}@[a-zA-Z0-9.-]{2,64}$/.test(upi) &&
        payee.length >= 2 &&
        payee.length <= 80),
    "Enter a valid UPI ID and registered payee name, or clear both.",
  );
  check(
    /^([01]\d|2[0-3]):[0-5]\d$/.test(opensAt) && opensAt < "18:00",
    "Choose an opening time before 6 pm.",
  );
  const lat = text("lat"),
    lng = text("lng");
  check(
    (!lat && !lng) ||
      (lat &&
        lng &&
        Math.abs(Number(lat)) <= 90 &&
        Math.abs(Number(lng)) <= 180),
    "Enter both store coordinates or leave both blank.",
  );
  return {
    upi,
    payee,
    opensAt,
    lat,
    lng,
    sunday: text("sunday") === "open" ? "open" : "closed",
  };
}
// India has a fixed UTC+05:30 offset. The host machine can use any time zone.
function shipTime(confirmedAt, settings) {
  const d = new Date(confirmedAt + 330 * minute);
  const hhmm = d.toISOString().slice(11, 16);
  if (
    (!d.getUTCDay() && settings.sunday !== "open") ||
    hhmm < (settings.opensAt || "09:00") ||
    hhmm > "18:00"
  )
    return null;
  return confirmedAt + 30 * minute;
}
function cancel(s, o, reason) {
  check(active(o) || pending(o), "This order is already closed.", 409);
  for (const l of o.lines) {
    const p = s.products.find((p) => p.id === l.id);
    if (p) p.stock += l.qty;
  }
  Object.assign(o, {
    status: "Cancelled",
    reason,
    riderId: null,
    eta: null,
    shipAt: null,
  });
  if (o.paidAt) o.refund = "Refund due";
}
function advance(s, now = Date.now()) {
  let changed = false;
  for (const o of s.orders) {
    if (o.status === "Awaiting payment" && o.expiresAt <= now) {
      cancel(
        s,
        o,
        "Payment window expired. If you paid, contact the shop with this ID and your bank reference. Do not pay again.",
      );
      changed = true;
    } else if (
      (o.paidAt || (o.payment === "cod" && o.confirmedAt)) &&
      ["Placed", "Packed"].includes(o.status) &&
      o.shipAt &&
      now >= o.shipAt &&
      !o.paused
    ) {
      Object.assign(o, {
        status: "Shipped",
        shippedAt: o.shipAt,
        automatic: true,
      });
      changed = true;
    }
  }
  return changed;
}
function giftFor(s, user) {
  if (
    s.orders.some(
      (o) => o.customerId === user && (o.status !== "Cancelled" || o.paidAt),
    )
  )
    return null;
  return s.giftClaims[user] ? "claimed" : "available";
}
function tracking(s, o, owner = false) {
  const {
    id,
    date,
    status,
    total,
    lines,
    discount,
    payment,
    reason,
    refund,
    paidAt,
    cashCollectedAt,
    expiresAt,
    automatic,
    shippedAt,
    deliveredAt,
  } = o;
  const rider = active(o) && s.riders.find((r) => r.id === o.riderId);
  const result = {
    id,
    date,
    status,
    total,
    lines,
    discount,
    payment: payment || "cod",
    reason,
    refund,
    paidAt,
    cashCollectedAt,
    expiresAt,
    automatic,
    shippedAt,
    deliveredAt,
    rider: rider ? { name: rider.name, phone: rider.phone } : null,
    eta: active(o) ? o.eta : null,
    shipAt:
      !o.paused && ["Placed", "Packed"].includes(status) ? o.shipAt : null,
  };
  if (owner) {
    Object.assign(result, {
      address: o.address,
      pin: o.pin,
      location: o.location,
      phone: o.phone,
      owner: true,
    });
    if (status === "Awaiting payment")
      Object.assign(result, { upi: o.upi, payee: o.payee });
  }
  return result;
}
function reserve(s, b, delivery, now = Date.now()) {
  check(["cod", "upi"].includes(b.payment), "Select a payment method.");
  const allowed = methods(s, delivery.customerId);
  const cod = b.payment === "cod";
  check(
    !cod || allowed.cod,
    "Cash on delivery is unavailable for this account. Review your payment options.",
  );
  const { upi, payee } = s.settings;
  check(
    cod || allowed.upi,
    "UPI checkout is not set up yet. Contact the store.",
    409,
  );
  check(
    !s.orders.some((o) => o.customerId === delivery.customerId && pending(o)),
    "You have a pending payment. Open My account → My orders to continue.",
    409,
  );
  if (b.gift)
    check(
      giftFor(s, delivery.customerId) === "claimed",
      "Claim your welcome gift before checkout. It is valid on your first order only.",
      409,
    );
  check(Array.isArray(b.items) && b.items.length > 0 && b.items.length <= 100);
  const seen = new Set();
  const lines = b.items.map((item) => {
    const { id, price, qty } = item || {};
    const p = s.products.find((p) => p.id === id);
    check(
      p &&
        !seen.has(id) &&
        price === p.price &&
        Number.isSafeInteger(qty) &&
        qty > 0 &&
        qty <= p.stock,
      "Price or stock changed. Refresh your bag.",
    );
    seen.add(id);
    return { id, name: p.name, price, qty };
  });
  const subtotal = lines.reduce((v, l) => v + l.price * l.qty, 0);
  const discount = b.gift ? Math.min(99, subtotal) : 0;
  const total = subtotal + (subtotal < 999 ? 59 : 0) - discount;
  check(
    total === b.total,
    "Your total changed. Refresh your bag and try again.",
    409,
  );
  for (const l of lines) s.products.find((p) => p.id === l.id).stock -= l.qty;
  const o = {
    id: id(),
    date: new Date(now).toISOString(),
    ...delivery,
    lines,
    subtotal,
    discount,
    total,
    payment: b.payment,
    ...(cod
      ? {
          status: "Placed",
          confirmedAt: now,
          shipAt: shipTime(now, s.settings),
        }
      : {
          upi,
          payee,
          status: "Awaiting payment",
          expiresAt: now + 30 * minute,
        }),
  };
  s.orders.unshift(o);
  return tracking(s, o, true);
}
async function route(settings, o, base = process.env.OSRM_BASE_URL) {
  const start = { lat: Number(settings.lat), lng: Number(settings.lng) },
    end = o.location;
  check(
    settings.lat && settings.lng && end,
    "Save a store pin and choose an order with a delivery pin, or enter the arrival time manually.",
  );
  if (base) {
    try {
      const url = new URL(
        base.replace(/\/+$/, "") +
          "/route/v1/driving/" +
          start.lng +
          "," +
          start.lat +
          ";" +
          end.lng +
          "," +
          end.lat +
          "?overview=false",
      );
      const res = await fetch(url, {
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      });
      const data = await res.json(),
        r = data.routes?.[0];
      if (
        !res.ok ||
        data.code !== "Ok" ||
        !Number.isFinite(r?.duration) ||
        !Number.isFinite(r?.distance) ||
        r.duration < 0 ||
        r.distance < 0
      )
        throw Error();
      return {
        source: "Road route",
        km: +(r.distance / 1000).toFixed(1),
        minutes: Math.max(1, Math.ceil(r.duration / 60)),
      };
    } catch {
      check(
        false,
        "Route unavailable. Check the map and enter a delivery time manually.",
        502,
      );
    }
  }
  const rad = Math.PI / 180;
  const h =
    Math.sin(((end.lat - start.lat) * rad) / 2) ** 2 +
    Math.cos(start.lat * rad) *
      Math.cos(end.lat * rad) *
      Math.sin(((end.lng - start.lng) * rad) / 2) ** 2;
  const km = 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
  return {
    source: "Straight-line estimate",
    km: +km.toFixed(1),
    minutes: Math.max(5, Math.ceil((km * 1.35 * 60) / 20)),
  };
}
function register(api, transact, { current, deliveryFor }) {
  function find(s, b) {
    const o = s.orders.find((x) => x.id === b.id);
    check(o, "Order not found.", 404);
    return o;
  }
  const update = (path, fn) =>
    api("post", "admin/" + path, (b) =>
      transact((s) => {
        const o = find(s, b);
        fn(s, o, b);
        return true;
      }, true),
    );
  api("get", "customer/active", async (_, req) => {
    const u = await current(req);
    return transact((s) => ({
      customerId: u.id,
      gift: giftFor(s, u.id),
      methods: methods(s, u.id),
      orders: s.orders
        .filter((o) => o.customerId === u.id && (active(o) || pending(o)))
        .map((o) => {
          const { id, status, rider, eta, automatic } = tracking(s, o);
          return { id, status, rider, eta, automatic };
        }),
    }));
  });
  api("post", "customer/claim", async (_, req) => {
    const u = await current(req);
    return transact((s) => {
      check(giftFor(s, u.id), "This gift is for first orders only.", 409);
      s.giftClaims[u.id] ??= Date.now();
      return { gift: "claimed" };
    }, true);
  });
  api("post", "order", async (b, req) => {
    const address = await deliveryFor(req, b.addressId);
    return transact((s) => reserve(s, b, address), true);
  });
  api("post", "customer/payment", async (b, req) => {
    const u = await current(req);
    return transact((s) => {
      const o = find(s, b);
      check(o.customerId === u.id, "Order not found.", 404);
      check(
        o.status === "Awaiting payment",
        "This payment window is closed. Refresh your order.",
        409,
      );
      if (b.action === "cancel") cancel(s, o, "Checkout cancelled.");
      else {
        const ref = String(b.reference || "").trim();
        check(
          /^\d{12}$/.test(ref),
          "Enter the 12-digit UPI reference from your payment app.",
        );
        check(
          !s.orders.some(
            (x) =>
              x.reference === ref &&
              (x.paidAt || x.status === "Payment review"),
          ),
          "This reference has already been submitted. Contact the store.",
          409,
        );
        Object.assign(o, {
          reference: ref,
          status: "Payment review",
          submittedAt: Date.now(),
        });
      }
      return tracking(s, o, true);
    }, true);
  });
  api("post", "track", async (b, req) => {
    let user;
    if (req.session.customerId) user = await current(req);
    return transact((s) => {
      const o = s.orders.find(
        (x) => x.id === String(b.id).trim().toUpperCase(),
      );
      const mine = !!user && user.id === o?.customerId;
      check(
        o &&
          (mine || (typeof b.phone === "string" && o.phone === b.phone.trim())),
        "Order not found. Check the order ID and phone number.",
        404,
      );
      return tracking(s, o, mine);
    });
  });
  update("payment", (s, o, b) => {
    check(
      o.status === "Payment review" && o.reference === b.reference,
      "Payment has changed. Refresh orders.",
      409,
    );
    if (b.action === "reject")
      return cancel(
        s,
        o,
        "Payment could not be verified. Contact the store with your bank reference before paying again.",
      );
    check(
      b.action === "approve" && b.amount === o.total,
      "Verify the exact bank credit first.",
    );
    const paidAt = Date.now();
    Object.assign(o, {
      paidAt,
      status: "Placed",
      shipAt: shipTime(paidAt, s.settings),
    });
  });
  update("refund", (_, o) => {
    check(o.refund === "Refund due", "There is no pending refund.");
    o.refund = "Refund sent";
  });
  api("get", "admin/riders", () => transact((s) => s.riders));
  api("post", "admin/rider", (b) =>
    transact((s) => {
      const r = s.riders.find((x) => x.id === b.id);
      check(!b.id || r, "Profile not found.", 404);
      if (b.action === "delete") {
        check(
          r && !s.orders.some((o) => active(o) && o.riderId === r.id),
          "Reassign active orders before deleting this profile.",
          409,
        );
        s.riders = s.riders.filter((x) => x.id !== r.id);
        return true;
      }
      const name = String(b.name || "").trim(),
        phone = String(b.phone || "").trim();
      check(
        name.length >= 2 && name.length <= 70 && /^[6-9]\d{9}$/.test(phone),
        "Enter a name and a valid 10-digit mobile number.",
      );
      check(
        !s.riders.some((x) => x.phone === phone && x !== r),
        "This mobile number is already on the team.",
        409,
      );
      const profile = { name, phone, available: b.available !== false };
      if (r) Object.assign(r, profile);
      else s.riders.unshift({ id: id(), ...profile });
      return true;
    }, true),
  );
  update("assign", (s, o, b) => {
    check(active(o), "Only active orders can be assigned.");
    check(
      b.riderId === null ||
        s.riders.some((r) => r.id === b.riderId && r.available),
      "Select an available delivery partner.",
    );
    o.riderId = b.riderId;
  });
  api("post", "admin/route", async (b) => {
    const { settings, o } = await transact((s) => ({
      settings: s.settings,
      o: find(s, b),
    }));
    check(active(o), "This order is not active.");
    const estimate = await route(settings, o);
    const depart = Math.max(
      Date.now(),
      o.status !== "Shipped" && !o.paused ? o.shipAt || 0 : 0,
    );
    return { ...estimate, at: depart + estimate.minutes * minute };
  });
  update("eta", (_, o, b) => {
    check(active(o), "This order is not active.");
    if (b.at === null) {
      o.eta = null;
      return;
    }
    check(
      Number.isSafeInteger(b.at) &&
        b.at > Date.now() &&
        b.at <= Date.now() + 90 * 86400000,
      "Choose a future time within 90 days.",
    );
    check(
      o.paused || o.status === "Shipped" || !o.shipAt || b.at >= o.shipAt,
      "Arrival must be after scheduled dispatch.",
    );
    const source = ["Road route", "Straight-line estimate"].includes(b.source)
      ? b.source
      : "Store estimate";
    o.eta = { at: b.at, source };
  });
  update("pause", (_, o, b) => {
    check(
      o.shipAt && ["Placed", "Packed"].includes(o.status),
      "Auto-dispatch is not pending.",
    );
    o.paused = b.paused === true;
    if (o.paused) o.eta = null;
  });
  update("status", (s, o, b) => {
    check(active(o), "Only confirmed, active orders can be updated.", 409);
    if (b.status === "Cancelled") return cancel(s, o, "Cancelled by the shop.");
    const allowed = {
      Placed: ["Packed", "Shipped"],
      Packed: ["Shipped"],
      Shipped: ["Delivered", ...(o.automatic ? ["Shipped", "Packed"] : [])],
    };
    check(
      allowed[o.status].includes(b.status),
      "Refresh to see the latest order status.",
      409,
    );
    if (b.status === "Shipped") o.shippedAt = Date.now();
    if (b.status === "Packed" && o.automatic) {
      o.paused = true;
      o.shippedAt = null;
      o.eta = null;
    }
    if (b.status === "Delivered") {
      if (o.payment === "cod" && o.confirmedAt) {
        check(
          b.cashCollected === o.total,
          "Confirm collection of the full COD amount.",
        );
        o.cashCollectedAt = Date.now();
      }
      o.deliveredAt = Date.now();
    }
    o.automatic = false;
    o.status = b.status;
  });
}
module.exports = {
  register,
  config,
  advance,
  tracking,
  shipTime,
  giftFor,
  route,
  reserve,
  pending,
};
