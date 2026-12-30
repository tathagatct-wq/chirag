const {
  randomBytes,
  randomInt,
  createHmac,
  timingSafeEqual,
} = require("node:crypto");
const lifetime = 300000,
  cooldown = 60000;
function fail(message, codeHttp = 400) {
  throw Object.assign(new Error(message), { codeHttp });
}
const env = process.env;
const preview =
  env.DEMO === "1" && env.OTP_PREVIEW === "1" && env.NODE_ENV !== "production";
function channels() {
  return {
    email: !!(env.RESEND_API_KEY && env.OTP_EMAIL_FROM),
    phone: !!(
      /^AC[0-9a-f]{32}$/i.test(env.TWILIO_ACCOUNT_SID || "") &&
      env.TWILIO_AUTH_TOKEN &&
      /^VA[0-9a-f]{32}$/i.test(env.TWILIO_VERIFY_SERVICE_SID || "")
    ),
    preview,
  };
}
async function deliver(kind, target, purpose, code) {
  const text =
    "Your Urban Mobile " +
    (purpose === "reset" ? "password reset" : "sign-up") +
    " code is " +
    code +
    ". Valid for 5 minutes. Never share this code.";
  if (preview) {
    console.log("[DEMO OTP]", purpose, kind, code);
    return;
  }
  if (kind === "phone") {
    const result = await twilio("Verifications", {
      To: "+91" + target,
      Channel: "sms",
    });
    if (
      !result ||
      result.status !== "pending" ||
      result.to !== "+91" + target ||
      result.channel !== "sms" ||
      result.service_sid !== env.TWILIO_VERIFY_SERVICE_SID ||
      !/^VE[0-9a-f]{32}$/i.test(result.sid || "")
    )
      throw Error("Unexpected verification response");
    return result.sid;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + env.RESEND_API_KEY,
    },
    body: JSON.stringify({
      from: env.OTP_EMAIL_FROM,
      to: [target],
      subject: "Urban Mobile verification code",
      text,
    }),
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  if (!response.ok) throw Error("Provider refused delivery");
}
async function twilio(action, parameters) {
  const response = await fetch(
    "https://verify.twilio.com/v2/Services/" +
      env.TWILIO_VERIFY_SERVICE_SID +
      "/" +
      action,
    {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(
            env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN,
          ).toString("base64"),
      },
      body: new URLSearchParams(parameters),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    },
  );
  if (!response.ok) {
    const details = await response.json().catch(() => ({}));
    // Report only the numeric provider error. Never log numbers, OTPs or credentials.
    console.warn(
      "[SMS verification]",
      action,
      response.status,
      Number.isInteger(details?.code) ? details.code : "",
    );
    if (
      action === "VerificationCheck" &&
      (response.status === 404 || details?.code === 60202)
    )
      return null;
    throw Error("SMS verification provider error");
  }
  return response.json();
}
async function checkPhone(sid, target, code) {
  const result = await twilio("VerificationCheck", {
    VerificationSid: sid,
    Code: code,
  });
  if (!result) return false;
  return (
    result.status === "approved" &&
    result.sid === sid &&
    result.to === "+91" + target &&
    result.channel === "sms" &&
    result.service_sid === env.TWILIO_VERIFY_SERVICE_SID
  );
}
function verification({
  send = deliver,
  verifyPhone = checkPhone,
  now = Date.now,
} = {}) {
  const secret = randomBytes(32),
    pending = new Map(),
    limits = new Map();
  const digest = (token, value) =>
    createHmac("sha256", secret)
      .update(JSON.stringify([token, value]))
      .digest();
  function prune() {
    for (const [key, v] of pending) if (v.expires <= now()) pending.delete(key);
    for (const [key, v] of limits) if (v.end <= now()) limits.delete(key);
  }
  function limit(key, max) {
    const item = limits.get(key) || { end: now() + 900000, count: 0 };
    if (item.count >= max)
      fail("Too many code requests. Try again later.", 429);
    item.count++;
    limits.set(key, item);
  }
  async function issue({ purpose, contacts, session, ip, version }) {
    prune();
    const pairs = Object.entries(contacts);
    const enabled = channels();
    for (const [kind, target] of pairs) {
      if (!enabled.preview && !enabled[kind])
        fail(
          (kind === "email" ? "Email" : "SMS") +
            " verification is unavailable. Please contact the store.",
          503,
        );
      const last = limits.get("sent:" + purpose + target);
      if (last)
        fail(
          "Wait " +
            Math.ceil((last.end - now()) / 1000) +
            " seconds before requesting another code.",
          429,
        );
    }
    limit("ip:" + ip, 20);
    for (const [, target] of pairs) limit("target:" + target, 5);
    const token = randomBytes(24).toString("hex");
    const codes = Object.fromEntries(
      pairs.map(([kind]) => [
        kind,
        String(randomInt(1000000)).padStart(6, "0"),
      ]),
    );
    const record = {
      session,
      purpose,
      contacts,
      version,
      expires: now() + lifetime,
      attempts: 5,
      hashes: {},
    };
    for (const [kind, target] of pairs) {
      if (kind !== "phone" || preview)
        record.hashes[kind] = digest(token, codes[kind]);
      limits.set("sent:" + purpose + target, { end: now() + cooldown });
    }
    for (const [key, previous] of pending) {
      if (previous.session === session && previous.purpose === purpose)
        pending.delete(key);
    }
    try {
      if (purpose !== "reset" || version)
        await Promise.all(
          pairs.map(async ([kind, target]) => {
            const sid = await send(kind, target, purpose, codes[kind]);
            if (kind === "phone" && !preview) {
              if (!/^VE[0-9a-f]{32}$/i.test(sid || ""))
                throw Error("Missing verification SID");
              record.phoneVerification = sid;
            }
          }),
        );
    } catch {
      fail(
        "Could not send your code. Please wait a minute and try again.",
        503,
      );
    }
    pending.set(token, record);
    return { token, retryAfter: 60, expiresIn: 300, preview };
  }
  async function consume({ token, codes }, purpose, session) {
    prune();
    const item = pending.get(token);
    if (
      !item ||
      item.purpose !== purpose ||
      !session ||
      item.session !== session
    )
      fail("Request a new verification code.");
    if (item.checking)
      fail("Verification is already in progress. Please wait.", 409);
    item.checking = true;
    try {
      const matches = Object.keys(item.contacts).every((k) => {
        const value = codes?.[k];
        return (
          typeof value === "string" &&
          /^\d{6}$/.test(value) &&
          ((k === "phone" && !preview) ||
            timingSafeEqual(digest(token, value), item.hashes[k]))
        );
      });
      let valid = matches && (purpose !== "reset" || !!item.version);
      if (valid && item.contacts.phone && !preview) {
        try {
          valid =
            !!item.phoneVerification &&
            (await verifyPhone(
              item.phoneVerification,
              item.contacts.phone,
              codes.phone,
            ));
        } catch {
          fail("Could not check the SMS code. Please try again.", 503);
        }
      }
      // A concurrent resend or an expiry may invalidate the challenge during the provider request.
      if (pending.get(token) !== item || item.expires <= now()) {
        pending.delete(token);
        fail("Request a new verification code.");
      }
      if (!valid) {
        if (--item.attempts <= 0) pending.delete(token);
        fail(
          item.attempts
            ? "Incorrect verification code. Please try again."
            : "Request a new code to continue.",
        );
      }
      pending.delete(token);
      return item;
    } finally {
      item.checking = false;
    }
  }
  return { issue, consume };
}
module.exports = { verification, channels };
