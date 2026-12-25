/* Locks the Secret Level prize with the riddle's answer. The answer and the code never go into this repository.

     node src/secret.mjs "RIDDLE TEXT" ANSWER DISCOUNT-CODE [shift]

   Writes content/secret.json. The answer has to be a single word. Then rebuild the site. */
import { webcrypto as c } from "node:crypto";
import { writeFileSync } from "node:fs";
const [riddle, answer, code, shift = "7"] = process.argv.slice(2);
if (!code) { console.error('Usage: node src/secret.mjs "RIDDLE TEXT" ANSWER DISCOUNT-CODE [shift]'); process.exit(1); }
const enc = new TextEncoder(), b64 = b => Buffer.from(b).toString("base64");
const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12));
const base = await c.subtle.importKey("raw", enc.encode(answer.toUpperCase().replace(/[^A-Z0-9]/g, "")), "PBKDF2", false, ["deriveKey"]);
const key = await c.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 200000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const prize = await c.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(code));
const text = riddle.toUpperCase().replace(/[A-Z]/g, l => String.fromCharCode((l.charCodeAt(0) - 65 + +shift) % 26 + 65));
writeFileSync(new URL("./content/secret.json", import.meta.url), JSON.stringify({ text, salt: b64(salt), iv: b64(iv), prize: b64(prize) }, null, 2) + "\n");
