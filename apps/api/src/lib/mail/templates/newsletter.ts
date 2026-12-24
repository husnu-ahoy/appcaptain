import { renderEmail, type RenderedEmail } from "../layout.js";
import { webUrl } from "../links.js";
import { hello } from "./format.js";

/** To a new Deniz Bülteni subscriber: fixed text only, so the form cannot mail arbitrary text to any address. */
export function newsletterWelcome(opts: { unsubscribePath: string }): RenderedEmail {
  return renderEmail({
    subject: "Deniz Bülteni'ne hoş geldin",
    preheader: "Kaydın tamam. Yeni rotalar ve deniz dünyasından haberler bu adrese gelecek.",
    art: "wave",
    heading: "Deniz Bülteni'ne hoş geldin",
    greeting: hello(null),
    paragraphs: [
      "Kaydın tamam. Yeni rotaları, deniz dünyasından haberleri ve fırsatları bu adrese göndereceğiz.",
      "İlk bülten gelene kadar teknelere göz atabilir ya da Deniz Rehberi'ndeki yazıları okuyabilirsin.",
    ],
    button: { label: "Tekneleri keşfet", url: webUrl("/tekne-kiralama") },
    secondary: { label: "Deniz Rehberi", url: webUrl("/blog") },
    link: { text: "Bülteni almak istemiyorsan:", label: "Bültenden ayrıl", url: webUrl(opts.unsubscribePath) },
    footer: "Bu e-postayı bu adres AhoyBoat'ta Deniz Bülteni'ne kaydedildiği için aldın. Kaydı sen yapmadıysan bültenden ayrılabilirsin.",
  });
}
