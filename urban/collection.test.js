const test = require("node:test");
const assert = require("node:assert/strict");
const upgrade = require("./collection");
test("existing product edits and orders survive upgrades, imports happen once", () => {
  const existing = { id: "1", name: "Custom product", stock: 7, price: 888 };
  const state = {
    products: [{ ...existing }],
    orders: [{ id: "existing-order" }],
  };
  upgrade(state);
  assert.equal(state.products.length, 11);
  assert.equal(state.products.at(-1).stock, 7);
  assert.equal(state.products.at(-1).price, 888);
  assert.deepEqual(state.orders, [{ id: "existing-order" }]);
  assert.equal(new Set(state.products.map((p) => p.id)).size, 11);
  state.products.shift();
  state.products[0].price = 100;
  state.settings.address = "Edited";
  state.enquiries.push({ id: "new" });
  const expected = structuredClone(state);
  upgrade(state);
  assert.deepEqual(state, expected);
});
