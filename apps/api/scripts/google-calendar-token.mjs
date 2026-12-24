// Connects AhoyBoat's Google account for calendar invitations. Run it on your own computer:
//
//   node apps/api/scripts/google-calendar-token.mjs path/to/client_secret.json
//
// The file is the OAuth client of type "Desktop app" downloaded from Google Cloud. Open the printed
// address in a browser and sign in with the account that will send the invitations. The three values for
// Vercel are written to a file next to the JSON, not to the screen; delete both afterwards.
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, resolve } from "node:path";

const file = process.argv[2];
if (!file) {
  console.error("Kullanım: node google-calendar-token.mjs client_secret.json");
  process.exit(1);
}
const { installed: client } = JSON.parse(readFileSync(file, "utf8"));
if (!client) {
  console.error('Bu dosya "Masaüstü uygulaması" türünde bir OAuth istemcisi değil.');
  process.exit(1);
}
const SCOPE = "https://www.googleapis.com/auth/calendar.events.owned";
const state = randomBytes(16).toString("hex");
const verifier = randomBytes(48).toString("base64url");

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.searchParams.get("state") !== state) return res.writeHead(404).end();
  const say = (text) => res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end(text);
  const fail = (text) => {
    say(`Olmadı: ${text}`);
    console.error(`Olmadı: ${text}`);
    process.exitCode = 1;
    server.close();
  };
  const code = url.searchParams.get("code");
  if (!code) return fail(url.searchParams.get("error") ?? "izin verilmedi");
  const answer = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: client.client_id,
      client_secret: client.client_secret,
      code_verifier: verifier,
      redirect_uri: `http://127.0.0.1:${server.address().port}`,
    }),
  });
  const token = await answer.json();
  if (!token.refresh_token) return fail(token.error ?? "Google kalıcı izin vermedi, tekrar dene");
  if (!token.scope?.split(" ").includes(SCOPE)) return fail("takvim izni işaretlenmedi, tekrar dene ve kutuyu işaretle");
  const out = join(dirname(resolve(file)), "vercel-takvim.env");
  writeFileSync(
    out,
    `GOOGLE_CALENDAR_CLIENT_ID=${client.client_id}\nGOOGLE_CALENDAR_CLIENT_SECRET=${client.client_secret}\nGOOGLE_CALENDAR_REFRESH_TOKEN=${token.refresh_token}\n`,
    { mode: 0o600 }
  );
  say("Hesap bağlandı. Bu sayfayı kapatabilirsin.");
  console.log(`Hazır. Üç değer bu dosyada: ${out}\nVercel'e ekledikten sonra dosyayı ve indirdiğin JSON'u sil.`);
  server.close();
});
server.listen(0, "127.0.0.1", () => {
  const query = new URLSearchParams({
    client_id: client.client_id,
    redirect_uri: `http://127.0.0.1:${server.address().port}`,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  console.log(`Bu adresi tarayıcıda aç ve daveti gönderecek hesapla giriş yap:\n\nhttps://accounts.google.com/o/oauth2/v2/auth?${query}\n`);
});
