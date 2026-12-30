// Store rules live in the same locked record as inventory and orders.
// A profile edit never grants payment rights.
function methods(shop, customerId) {
  const rule =
    shop.paymentRules?.customers?.[customerId] ?? shop.paymentRules?.mode;
  return {
    cod: rule === "both",
    upi: !!(shop.settings.upi && shop.settings.payee),
  };
}
function summary(shop) {
  const rules = shop.paymentRules;
  return {
    codDefault: rules?.mode === "both",
    exceptionCount: Object.keys(rules?.customers || {}).length,
    paymentRevision: rules?.revision || 0,
  };
}
function register(api, transact, store, check) {
  api("get", "admin/customers", async () => {
    const contacts = await store.contacts();
    return transact((shop) => ({
      ...summary(shop),
      people: contacts.map(({ id, name, email, phone }) => ({
        id,
        name,
        email,
        phone,
        rule: shop.paymentRules?.customers?.[id] ?? "inherit",
        cod: methods(shop, id).cod,
      })),
    }));
  });
  api("post", "admin/payments", async (b) => {
    check(
      ["store", "everyone", "customer"].includes(b.scope),
      "Select a payment setting.",
    );
    const individual = b.scope === "customer";
    check(
      ["both", "prepaid"].includes(b.mode) ||
        (individual && b.mode === "inherit"),
      "Invalid payment method.",
    );
    if (individual) {
      check(
        typeof b.id === "string" && /^[a-f0-9]{32}$/.test(b.id),
        "Invalid customer ID.",
      );
      check(await store.get("id", b.id), "Customer not found.", 404);
    }
    return transact((shop) => {
      const rules = (shop.paymentRules ??= {
        mode: "prepaid",
        customers: {},
        revision: 0,
      });
      check(
        b.revision === rules.revision,
        "Payment rules changed. Refresh and review the latest settings.",
        409,
      );
      if (individual) {
        if (b.mode === "inherit") delete rules.customers[b.id];
        else rules.customers[b.id] = b.mode;
      } else {
        rules.mode = b.mode;
        if (b.scope === "everyone") rules.customers = {};
      }
      rules.revision++;
      return summary(shop);
    }, true);
  });
}
module.exports = { methods, summary, register };
