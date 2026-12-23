import { renderEmail, type RenderedEmail } from "../layout.js";
import { captainUrl, webUrl } from "../links.js";
import { excerpt, hello } from "./format.js";

export interface MessageMailData {
  boatTitle: string | null;
  senderName: string;
  recipientName: string | null;
  content: string;
}

const FOOTER =
  "Bu e-postayı AhoyBoat'ta sana yeni bir mesaj geldiği için aldın. Arka arkaya gelen mesajlar için tek e-posta gönderiyoruz.";

export function newMessageForCaptain(m: MessageMailData): RenderedEmail {
  return renderEmail({
    subject: m.boatTitle ? `${m.senderName} sana yazdı: ${m.boatTitle}` : `${m.senderName} sana yazdı`,
    preheader: excerpt(m.content, 90),
    side: "Kaptan",
    heading: "Yeni mesajın var",
    greeting: hello(m.recipientName, "kaptan"),
    paragraphs: [`${m.senderName}, ${m.boatTitle ?? "ilanın"} hakkında sana mesaj gönderdi.`],
    quote: { label: m.senderName, text: excerpt(m.content, 600) },
    button: { label: "Mesajı yanıtla", url: captainUrl("/mesajlar") },
    footer: FOOTER,
  });
}

export function newMessageForGuest(m: MessageMailData): RenderedEmail {
  return renderEmail({
    subject: m.boatTitle ? `Kaptandan yeni mesaj: ${m.boatTitle}` : "Kaptandan yeni mesaj",
    preheader: excerpt(m.content, 90),
    heading: "Kaptan sana yazdı",
    greeting: hello(m.recipientName),
    paragraphs: [`${m.senderName}, ${m.boatTitle ?? "talebin"} hakkında sana mesaj gönderdi.`],
    quote: { label: m.senderName, text: excerpt(m.content, 600) },
    button: { label: "Mesajı yanıtla", url: webUrl("/mesajlarim") },
    footer: FOOTER,
  });
}
