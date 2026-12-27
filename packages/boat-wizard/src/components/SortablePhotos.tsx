"use client";

import { cn, FontAwesomeIcon, faEllipsis, faGripVertical } from "@ahoy/ui";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { SerializedBoat } from "../types";

type Photo = SerializedBoat["photos"][number];

const moved = (ids: string[], id: string, to: number) => {
  const next = ids.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, id);
  return next;
};

/** Sürüklerken sayfanın kaymaya başladığı kenar payı (üst menü ve alt çubuk dahil). */
const EDGE = 130;

/**
 * Sıralanabilir fotoğraflar. Fareyle fotoğrafın kendisinden, dokunmatikte tutamaçtan
 * sürüklenir (sayfa kaydırması bozulmasın diye); tutamaçta ok tuşları da çalışır.
 * Sıra bırakınca kaydedilir, ilk sıradaki kapaktır.
 */
export function SortablePhotos({
  photos,
  busy,
  onReorder,
  onRemove,
}: {
  photos: Photo[];
  busy: boolean;
  onReorder: (photoIds: string[]) => void;
  onRemove: (photoId: string) => void;
}) {
  const saved = photos.map((p) => p.id).join("|");
  const [order, setOrder] = useState<string[]>(() => photos.map((p) => p.id));
  const orderRef = useRef(order);
  const [dragging, setDragging] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const stopDrag = useRef<(() => void) | null>(null);

  const show = (ids: string[]) => {
    orderRef.current = ids;
    setOrder(ids);
  };

  // Kayıttan gelen sıra (yükleme, silme, kaydedilen sıralama) ekrandakinin yerine geçer.
  useEffect(() => {
    show(saved ? saved.split("|") : []);
  }, [saved, busy]);
  useEffect(() => () => stopDrag.current?.(), []);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.("[data-photo-menu]")) setMenu(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const commit = (ids: string[]) => {
    show(ids);
    if (ids.join("|") !== saved) onReorder(ids);
  };

  function startDrag(e: ReactPointerEvent, id: string) {
    const target = e.target as Element;
    const onGrip = !!target.closest("[data-photo-grip]");
    if (busy || e.button !== 0 || (!onGrip && (e.pointerType !== "mouse" || target.closest("button, a")))) return;
    e.preventDefault();
    setMenu(null);
    setDragging(id);
    // Yer değiştiren kutu imlecin altında kalır; ondan çıkılmadan aynı ikili yeniden yer değiştirmez.
    let last: string | null = null;
    const at = { x: e.clientX, y: e.clientY };
    const swap = () => {
      const over = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>("[data-photo-id]")?.dataset.photoId ?? null;
      if (over === id) last = null;
      else if (over && over !== last) {
        last = over;
        show(moved(orderRef.current, id, orderRef.current.indexOf(over)));
      }
    };
    const move = (ev: PointerEvent) => {
      at.x = ev.clientX;
      at.y = ev.clientY;
      swap();
    };
    // Ekranın üst ya da alt kenarına gelince sayfa kayar; uzun listede başa taşınabilsin.
    const scroll = window.setInterval(() => {
      const step = at.y < EDGE ? -14 : at.y > window.innerHeight - EDGE ? 14 : 0;
      if (!step) return;
      window.scrollBy(0, step);
      swap();
    }, 16);
    const stop = () => {
      window.clearInterval(scroll);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      stopDrag.current = null;
    };
    const up = () => {
      stop();
      setDragging(null);
      commit(orderRef.current);
    };
    const cancel = () => {
      stop();
      setDragging(null);
      show(saved.split("|"));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    stopDrag.current = stop;
  }

  const shown = order.flatMap((id) => photos.find((p) => p.id === id) ?? []);
  const round = "grid h-9 w-9 place-items-center rounded-full bg-white/95 text-ink shadow-sm transition hover:bg-white disabled:opacity-60";

  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4" aria-label="Fotoğrafların sırası">
      {shown.map((p, i) => {
        const shift = (step: number) => commit(moved(order, p.id, i + step));
        const items = [
          i > 0 && { label: "Kapak yap", run: () => shift(-i) },
          i > 0 && { label: "Öne al", run: () => shift(-1) },
          i < shown.length - 1 && { label: "Geriye al", run: () => shift(1) },
        ].filter((x): x is { label: string; run: () => void } => !!x);
        return (
          <li
            key={p.id}
            data-photo-id={p.id}
            onPointerDown={(e) => startDrag(e, p.id)}
            className={cn(
              "relative select-none rounded-2xl border border-gray-200 bg-gray-100 transition-shadow",
              i === 0 && "col-span-2",
              busy ? "cursor-progress" : dragging ? "cursor-grabbing" : "cursor-grab",
              dragging === p.id && "z-10 opacity-80 shadow-modal ring-2 ring-brand-500"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={p.publicUrl ?? ""}
              alt={p.altText ?? `${i + 1}. fotoğraf`}
              draggable={false}
              className={cn("w-full rounded-2xl object-cover", i === 0 ? "aspect-[16/9]" : "aspect-[4/3]")}
            />
            <span className="absolute left-3 top-3 rounded-lg bg-white/95 px-2.5 py-1 text-[12.5px] font-semibold text-brand-600 shadow-sm">
              {i === 0 ? "Kapak fotoğrafı" : i + 1}
            </span>
            <div className="absolute right-3 top-3 flex gap-2" data-photo-menu>
              <button
                type="button"
                data-photo-grip
                disabled={busy}
                aria-label={`${i + 1}. fotoğrafı taşı: sürükle ya da ok tuşlarını kullan`}
                onKeyDown={(e) => {
                  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
                  if (!step || i + step < 0 || i + step >= shown.length) return;
                  e.preventDefault();
                  shift(step);
                }}
                className={cn(round, "touch-none cursor-grab")}
              >
                <FontAwesomeIcon icon={faGripVertical} className="text-[14px]" aria-hidden />
              </button>
              <button
                type="button"
                aria-label={`${i + 1}. fotoğrafın seçenekleri`}
                aria-haspopup="menu"
                aria-expanded={menu === p.id}
                disabled={busy}
                onClick={() => setMenu(menu === p.id ? null : p.id)}
                className={round}
              >
                <FontAwesomeIcon icon={faEllipsis} className="text-[15px]" aria-hidden />
              </button>
              {menu === p.id ? (
                <div role="menu" className="absolute right-0 top-11 z-10 w-36 rounded-xl sm:w-44 border border-gray-200 bg-white p-1 shadow-modal">
                  {items.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenu(null);
                        item.run();
                      }}
                      className="w-full rounded-lg px-3 py-2 text-left text-[14px] font-medium text-ink hover:bg-gray-50"
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenu(null);
                      onRemove(p.id);
                    }}
                    className="w-full rounded-lg px-3 py-2 text-left text-[14px] font-medium text-danger-600 hover:bg-danger-50"
                  >
                    Sil
                  </button>
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
