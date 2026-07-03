import crypto from "node:crypto";

function getSecret() {
  const secret = process.env.UNSUBSCRIBE_SECRET;
  if (!secret) throw new Error("Missing UNSUBSCRIBE_SECRET");
  return secret;
}

export function sign(email) {
  if (typeof email !== "string" || !email) {
    throw new Error("email is required to sign");
  }
  return crypto.createHmac("sha256", getSecret()).update(email).digest("hex");
}

export function verify(email, sig) {
  if (typeof email !== "string" || !email) return false;
  if (typeof sig !== "string" || !sig) return false;

  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(email)
    .digest();
  const provided = Buffer.from(sig, "hex");

  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}
