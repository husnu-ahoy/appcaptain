import { renderEmail, type RenderedEmail } from "../layout.js";
import { adminUrl, webUrl } from "../links.js";
import { hello, reference } from "./format.js";

const TEAM_FOOTER = "Bu e-postayı AhoyBoat ekibine gelen yeni kayıtlar için aldın.";

/** To the Ahoy team: every value is escaped by the layout. */
export function affiliateRequestForTeam(r: {
  ticketId: string;
  name: string;
  email: string;
  channel: string;
  link: string;
  note: string | null;
}): RenderedEmail {
  return renderEmail({
    subject: `Yeni tanıtım ortağı kaydı: ${r.name} [${reference(r.ticketId)}]`,
    side: "Ekip",
    heading: "Yeni tanıtım ortağı kaydı",
    paragraphs: ["Web sitesinden bir tanıtım ortağı kaydı geldi. Çalışma koşullarını admin panelinden yanıtlayabilirsin."],
    details: [
      { icon: "user", label: "Ad soyad", value: r.name },
      { icon: "mail", label: "E-posta", value: r.email },
      { icon: "flag", label: "Kanal", value: r.channel },
      { icon: "link", label: "Adres", value: r.link },
      { icon: "ref", label: "Kayıt no", value: reference(r.ticketId) },
    ],
    ...(r.note ? { quote: { label: "Not", text: r.note } } : {}),
    button: { label: "Admin panelinde aç", url: adminUrl(`/support/${encodeURIComponent(r.ticketId)}`) },
    footer: TEAM_FOOTER,
  });
}

/** To the person who filled the form: fixed text only, so the form cannot mail arbitrary text to any address. */
export function affiliateRequestReceived(opts: { ticketId: string }): RenderedEmail {
  return renderEmail({
    subject: `Tanıtım ortağı kaydın alındı [${reference(opts.ticketId)}]`,
    art: "wave",
    heading: "Tanıtım ortağı kaydın alındı",
    greeting: hello(null),
    paragraphs: ["Kaydını aldık. Ekibimiz kanalına bakıp çalışma koşullarını bu adrese yazacak."],
    details: [{ icon: "ref", label: "Kayıt no", value: reference(opts.ticketId) }],
    button: { label: "Tanıtım ortaklığı", url: webUrl("/tanitim-ortagi") },
    notes: ["Bu kaydı sen oluşturmadıysan bu e-postayı yok sayabilirsin."],
    footer: "Bu e-postayı bu adres için AhoyBoat'ta bir tanıtım ortağı kaydı oluşturulduğu için aldın.",
  });
}

/** To the Ahoy team: a boat owner opened an account in the captain panel. */
export function captainSignupForTeam(r: { id: string; name: string | null; email: string; viaGoogle: boolean }): RenderedEmail {
  return renderEmail({
    subject: `Yeni tekne sahibi kaydı: ${r.name || r.email}`,
    side: "Ekip",
    heading: "Yeni tekne sahibi kaydı",
    paragraphs: ["Kaptan panelinde yeni bir hesap açıldı."],
    details: [
      { icon: "user", label: "Ad soyad", value: r.name || "Yazılmadı" },
      { icon: "mail", label: "E-posta", value: r.email },
      { icon: "check", label: "Kayıt yolu", value: r.viaGoogle ? "Google ile" : "E-posta ile" },
    ],
    button: { label: "Admin panelinde aç", url: adminUrl(`/users/${encodeURIComponent(r.id)}`) },
    footer: TEAM_FOOTER,
  });
}
