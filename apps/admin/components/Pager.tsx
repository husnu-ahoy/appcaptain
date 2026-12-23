"use client";

import { useEffect } from "react";
import { Button, Icon } from "@ahoy/ui/panel";

/** Liste altı: "21–40 / 53" ve önceki / sonraki sayfa. */
export function Pager({
  page,
  limit,
  total,
  onPage,
}: {
  page: number;
  limit: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / limit));
  // Son satır da işlenince boş kalan sayfadan geri dön.
  useEffect(() => {
    if (total > 0 && page > last) onPage(last);
  }, [page, last, total, onPage]);
  if (last <= 1) return null;
  return (
    <div className="cp-admin-pager">
      <span>
        {(page - 1) * limit + 1}–{Math.min(page * limit, total)} / {total}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="icon" aria-label="Önceki sayfa" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <Icon name="chevron-left" />
        </Button>
        <Button variant="secondary" size="icon" aria-label="Sonraki sayfa" disabled={page >= last} onClick={() => onPage(page + 1)}>
          <Icon name="chevron-right" />
        </Button>
      </div>
    </div>
  );
}
