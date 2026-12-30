const test = require("node:test"),
  assert = require("node:assert/strict");
process.env.NODE_ENV = "test";
process.env.DEMO = "1";
process.env.OTP_PREVIEW = "1";
const { verification } = require("./otp");
test("expiry, cooldown, purpose, retry limit and single-use verification", async () => {
  let now = 1000,
    code;
  const service = verification({
    now: () => now,
    send: async (_, __, ___, v) => {
      code = v;
    },
  });
  const options = {
    purpose: "signup",
    session: "browser1",
    contacts: { email: "demo@example.org" },
    ip: "demo",
  };
  const issue = async () => ({
    ...(await service.issue(options)),
    codes: { email: code },
  });
  let r = await issue();
  await assert.rejects(issue(), { codeHttp: 429 });
  await assert.rejects(() => service.consume(r, "reset", options.session));
  now += 60001;
  let r2 = await issue();
  await assert.rejects(() => service.consume(r, "signup", options.session));
  const consume = () => service.consume(r2, "signup", options.session);
  await consume();
  await assert.rejects(consume);
  now += 60001;
  r2 = await issue();
  now += 300001;
  await assert.rejects(consume);
  r2 = await issue();
  for (let i = 0; i < 5; i++)
    await assert.rejects(() =>
      service.consume({ ...r2, codes: {} }, "signup", options.session),
    );
  await assert.rejects(consume);
});
