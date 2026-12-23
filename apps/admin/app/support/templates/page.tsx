"use client";

import { TemplateManager } from "../../../components/TemplateManager";
import { api } from "../../../lib/api";

const CATEGORIES = ["Genel", "Rezervasyon", "Ödeme", "Teknik", "Hesap"].map((c) => ({ value: c, label: c }));

export default function SupportTemplatesPage() {
  return (
    <TemplateManager
      title="Yanıt şablonları"
      groupLabel="Kategori"
      groups={CATEGORIES}
      freeGroup
      load={() => api.listTemplates().then((d) => d.templates.map((t) => ({ id: t.id, name: t.name, body: t.body, group: t.category ?? "" })))}
      save={(t) =>
        t.id
          ? api.updateTemplate(t.id, { name: t.name, body: t.body, category: t.group || null })
          : api.createTemplate({ name: t.name, body: t.body, category: t.group || undefined })
      }
      remove={api.deleteTemplate}
    />
  );
}
