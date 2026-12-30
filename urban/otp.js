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
      env.TWILIO_ACCOUNT_SID &&
      env.TWILIO_AUTH_TOKEN &&
      env.TWILIO_FROM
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
  const mail = kind === "email";
  const sid = env.TWILIO_ACCOUNT_SID;
  const url = mail
    ? "https://api.resend.com/emails"
    : "https://api.twilio.com/2010-04-01/Accounts/" +
      encodeURIComponent(sid) +
      "/Messages.json";
  const headers = mail
    ? {
        "Content-Type": "application/json",
        Authorization: "Bearer " + env.RESEND_API_KEY,
      }
    : {
        Authorization:
          "Basic " +
          Buffer.from(sid + ":" + env.TWILIO_AUTH_TOKEN).toString("base64"),
      };
  const body = mail
    ? JSON.stringify({
        from: env.OTP_EMAIL_FROM,
        to: [target],
        subject: "Urban Mobile verification code",
        text,
      })
    : new URLSearchParams({
        From: env.TWILIO_FROM,
        To: "+91" + target,
        Body: text,
      });
  const response = await fetch(url, {
    method: "POST",
    headers,
    body,
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  if (!response.ok) throw Error("Provider refused delivery");
}
function verification({ send = deliver, now = Date.now } = {}) {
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
          pairs.map(([kind, target]) =>
            send(kind, target, purpose, codes[kind]),
          ),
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
  function consume({ token, codes }, purpose, session) {
    prune();
    const item = pending.get(token);
    if (
      !item ||
      item.purpose !== purpose ||
      !session ||
      item.session !== session
    )
      fail("Request a new verification code.");
    const matches = Object.keys(item.hashes).map((k) => {
      const value = codes?.[k];
      return (
        typeof value === "string" &&
        /^\d{6}$/.test(value) &&
        timingSafeEqual(digest(token, value), item.hashes[k])
      );
    });
    if (!matches.every(Boolean) || (!item.version && purpose === "reset")) {
      if (--item.attempts <= 0) pending.delete(token);
      fail(
        item.attempts
          ? "Incorrect verification code. Please try again."
          : "Request a new code to continue.",
      );
    }
    pending.delete(token);
    return item;
  }
  return { issue, consume };
}
module.exports = { verification, channels };
