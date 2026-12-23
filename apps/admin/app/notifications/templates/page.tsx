"use client";

import { TemplateManager, type TemplateDraft } from "../../../components/TemplateManager";
import { api } from "../../../lib/api";

const TYPES = [
  { value: "CUSTOM", label: "Genel" },
  { value: "REMINDER", label: "Hatırlatma" },
  { value: "CAMPAIGN", label: "Kampanya" },
  { value: "APPROVAL", label: "Onay" },
  { value: "REJECTION", label: "Red" },
];
/** Tek tek kaptana giden onay ve red e-postaları otomatik; bunlar toplu gönderim için. */
const STARTERS: TemplateDraft[] = [
  {
    name: "Takvim hatırlatması",
    group: "REMINDER",
    subject: "Takvimini güncel tut",
    body: "Merhaba,\n\nTeknenin dolu olduğu günleri panelindeki takvimden kapatabilirsin. Güncel takvim, boşa giden isteklerin önüne geçer.\n\nAhoyBoat ekibi",
  },
  {
    name: "Yeni özellik duyurusu",
    group: "CUSTOM",
    subject: "Panelinde yenilik var",
    body: "Merhaba,\n\nPaneline yeni bir özellik ekledik.\n\nSorun olursa bu e-postayı yanıtlaman yeterli.\n\nAhoyBoat ekibi",
  },
];

export default function NotificationTemplatesPage() {
  return (
    <TemplateManager
      title="E-posta şablonları"
      groupLabel="Tür"
      groups={TYPES}
      withSubject
      starters={STARTERS}
      load={() =>
        api
          .listNotificationTemplates()
          .then((d) => d.templates.map((t) => ({ id: t.id, name: t.name, group: t.type, subject: t.subject, body: t.body })))
      }
      save={(t) => {
        const body = { name: t.name, type: t.group, subject: t.subject ?? "", body: t.body };
        return t.id ? api.updateNotificationTemplate(t.id, body) : api.createNotificationTemplate(body);
      }}
      remove={api.deleteNotificationTemplate}
    />
  );
}
