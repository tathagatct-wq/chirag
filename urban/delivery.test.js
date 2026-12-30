const test = require("node:test");
const assert = require("node:assert/strict");
test("unconfigured channels fail closed and provider requests use only the intended destination", async (t) => {
  const env = process.env;
  for (const k of [
    "RESEND_API_KEY",
    "OTP_EMAIL_FROM",
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_FROM",
  ])
    delete env[k];
  Object.assign(env, { NODE_ENV: "production", DEMO: "1", OTP_PREVIEW: "1" });
  const { verification, channels } = require("./otp");
  assert.deepEqual(channels(), { email: false, phone: false, preview: false });
  const service = verification();
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, ...options });
    return { ok: requests.length <= 2 };
  });
  const email = "demo@example.org",
    phone = "9000000001";
  const issue = (contacts) =>
    service.issue({
      contacts,
      purpose: "signup",
      session: "test",
      ip: "127.0.0.1",
    });
  await assert.rejects(issue({ email }), { codeHttp: 503 });
  Object.assign(env, {
    RESEND_API_KEY: "test",
    OTP_EMAIL_FROM: "store@example.org",
  });
  await assert.rejects(issue({ email, phone }), { codeHttp: 503 });
  assert.equal(requests.length, 0);
  await issue({ email });
  Object.assign(env, {
    TWILIO_ACCOUNT_SID: "test",
    TWILIO_AUTH_TOKEN: "test",
    TWILIO_FROM: "+10000000000",
  });
  await issue({ phone });
  assert.equal(requests[0].url, "https://api.resend.com/emails");
  const mail = JSON.parse(requests[0].body);
  assert.deepEqual(mail.to, [email]);
  assert.match(mail.text, /\b\d{6}\b/);
  assert.equal(
    requests[1].url,
    "https://api.twilio.com/2010-04-01/Accounts/test/Messages.json",
  );
  assert.equal(requests[1].body.get("To"), "+91" + phone);
  assert.match(requests[1].body.get("Body"), /\b\d{6}\b/);
  await assert.rejects(issue({ email: "reject@example.org" }), {
    codeHttp: 503,
  });
});
