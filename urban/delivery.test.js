const test = require("node:test");
const assert = require("node:assert/strict");

test("real provider routing, verification and fail-closed behavior", async (t) => {
  const env = process.env;
  for (const k of [
    "RESEND_API_KEY",
    "OTP_EMAIL_FROM",
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_VERIFY_SERVICE_SID",
  ])
    delete env[k];
  Object.assign(env, { NODE_ENV: "production", DEMO: "1", OTP_PREVIEW: "1" });
  const { verification, channels } = require("./otp");
  assert.deepEqual(channels(), { email: false, phone: false, preview: false });

  const requests = [],
    records = new Map(),
    emailCodes = new Map();
  const serviceSid = "VA" + "a".repeat(32);
  const accountSid = "AC" + "b".repeat(32);
  let serial = 0,
    blockCheck,
    resumeCheck,
    wrongTarget = false;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, ...options });
    const response = (data, status = 200) => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => data,
    });
    if (url === "https://api.resend.com/emails") {
      const body = JSON.parse(options.body);
      if (body.to[0] === "reject@example.org") return response({}, 403);
      emailCodes.set(body.to[0], body.text.match(/\b\d{6}\b/)[0]);
      return response({});
    }
    assert.equal(
      options.headers.Authorization,
      "Basic " + Buffer.from(accountSid + ":test-token").toString("base64"),
    );
    const endpoint =
      "https://verify.twilio.com/v2/Services/" + serviceSid + "/";
    if (url === endpoint + "Verifications") {
      assert.equal(options.body.get("Channel"), "sms");
      assert.equal(options.body.has("CustomCode"), false);
      assert.equal(options.body.has("From"), false);
      const sid = "VE" + (++serial).toString(16).padStart(32, "0");
      const record = {
        sid,
        service_sid: serviceSid,
        to: options.body.get("To"),
        channel: "sms",
        status: "pending",
      };
      records.set(sid, record);
      return response(record);
    }
    assert.equal(url, endpoint + "VerificationCheck");
    const sid = options.body.get("VerificationSid");
    const record = records.get(sid);
    assert.equal(options.body.has("To"), false);
    if (blockCheck) {
      blockCheck();
      await new Promise((resolve) => {
        resumeCheck = resolve;
      });
    }
    if (!record) return response({ code: 20404 }, 404);
    if (options.body.get("Code") !== "123456") return response(record);
    records.delete(sid);
    return response({
      ...record,
      status: "approved",
      ...(wrongTarget ? { to: "+919000000009" } : {}),
    });
  });

  const email = "demo@example.org",
    phone = "9000000001";
  const service = verification();
  const issue = (
    contacts,
    purpose = "signup",
    version = null,
    session = "test",
  ) => service.issue({ contacts, purpose, version, session, ip: "127.0.0.1" });
  const consume = (r, codes, purpose = "signup", session = "test") =>
    service.consume({ token: r.token, codes }, purpose, session);

  await assert.rejects(issue({ email }), { codeHttp: 503 });
  Object.assign(env, {
    RESEND_API_KEY: "test",
    OTP_EMAIL_FROM: "store@example.org",
  });
  await assert.rejects(issue({ email, phone }), { codeHttp: 503 });
  assert.equal(requests.length, 0);
  const mail = await issue({ email });
  assert.deepEqual(JSON.parse(requests[0].body).to, [email]);
  await consume(mail, { email: emailCodes.get(email) });
  await assert.rejects(issue({ email: "reject@example.org" }), {
    codeHttp: 503,
  });

  Object.assign(env, {
    TWILIO_ACCOUNT_SID: accountSid,
    TWILIO_AUTH_TOKEN: "test-token",
    TWILIO_VERIFY_SERVICE_SID: serviceSid,
  });
  assert.deepEqual(channels(), { email: true, phone: true, preview: false });
  const sms = await issue({ phone });
  assert.equal(
    requests.at(-1).url,
    "https://verify.twilio.com/v2/Services/" + serviceSid + "/Verifications",
  );
  assert.equal(requests.at(-1).body.get("To"), "+91" + phone);
  assert.equal(sms.sid, undefined);
  const before = requests.length;
  await assert.rejects(consume(sms, { phone: "123456" }, "signup", "other"));
  await assert.rejects(consume(sms, { phone: "123456" }, "reset"));
  assert.equal(requests.length, before);
  await assert.rejects(consume(sms, { phone: "000000" }));
  const verified = await consume(sms, { phone: "123456" });
  assert.deepEqual(verified.contacts, { phone });
  await assert.rejects(consume(sms, { phone: "123456" }));

  const dualEmail = "both@example.org",
    dualPhone = "9000000002";
  const both = await issue({ email: dualEmail, phone: dualPhone });
  const count = requests.length;
  await assert.rejects(consume(both, { phone: "123456" }));
  assert.equal(requests.length, count); // Missing email must not consume the provider OTP.
  await consume(both, { email: emailCodes.get(dualEmail), phone: "123456" });

  // Unknown reset contacts receive no provider request and can never be accepted.
  const noAccount = await issue({ phone: "9000000003" }, "reset");
  const resetCount = requests.length;
  await assert.rejects(consume(noAccount, { phone: "123456" }, "reset"));
  assert.equal(requests.length, resetCount);
  const reset = await issue({ phone }, "reset", "existing-credential");
  const result = await consume(reset, { phone: "123456" }, "reset");
  assert.equal(result.version, "existing-credential");

  // A mismatched provider response is denied.
  const mismatched = await issue({ phone: "9000000004" });
  wrongTarget = true;
  await assert.rejects(consume(mismatched, { phone: "123456" }));
  wrongTarget = false;

  // Concurrent submissions cannot reuse one successful verification.
  const concurrent = await issue({ phone: "9000000005" });
  const checking = new Promise((resolve) => {
    blockCheck = resolve;
  });
  const first = consume(concurrent, { phone: "123456" });
  await checking;
  await assert.rejects(consume(concurrent, { phone: "123456" }), {
    codeHttp: 409,
  });
  resumeCheck();
  await first;
  blockCheck = null;
  await assert.rejects(consume(concurrent, { phone: "123456" }));
});
