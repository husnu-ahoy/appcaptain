"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  BOOKING_STATUS_LABELS,
  BookingStatus,
  GuestSenderType,
  LEAK_BLOCK_TEXT,
  blockedLeak,
  guestContactVisible,
  type CaptainGuestConversationDTO,
  type LeakBlockCode,
  type GuestMessageDTO,
} from "@ahoy/shared";
import { useInboxPulse } from "@ahoy/ui/inbox-pulse";
import { AppShell } from "../../components/layout/AppShell";
import { ConversationSafety } from "../../components/ConversationSafety";
import {
  Alert,
  Button,
  Count,
  EmptyState,
  Icon,
  Input,
  PageHeader,
  SkeletonRows,
  StatusTag,
  type Tone,
} from "../../components/ds";
import { api, ApiError } from "../../lib/api";

const BOOKING_STATUS_TONE: Record<string, Tone> = {
  PENDING: "warning",
  OFFERED: "info",
  APPROVED: "success",
  REJECTED: "danger",
  CANCELLED: "neutral",
  COMPLETED: "info",
  EXPIRED: "neutral",
};

function statusLabel(status: string): string {
  return BOOKING_STATUS_LABELS[status as BookingStatus] ?? status;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  if (diff < 3_600_000) return `${Math.max(1, Math.floor(diff / 60_000))} dk`;
  if (diff < 86_400_000)
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

/** Bu kadar yakınsa "en alttayım" sayılır: yeni mesaj gelince görünüm onunla birlikte iner. */
const NEAR_BOTTOM_PX = 140;

function MessagesContent() {
  const [conversations, setConversations] = useState<CaptainGuestConversationDTO[]>([]);
  const [selected, setSelected] = useState<CaptainGuestConversationDTO | null>(null);
  const [messages, setMessages] = useState<GuestMessageDTO[]>([]);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  // Yazarken uyarı: sunucu da aynı kuralla durdurur. Rezervasyon onaylıysa yalnız AhoyBoat dışına çıkma önerisi durur.
  const [leak, setLeak] = useState<LeakBlockCode | null>(null);
  const contactShared = guestContactVisible(selected?.booking?.status);
  useEffect(() => {
    if (input.trim().length < 3) return setLeak(null);
    const timer = setTimeout(() => setLeak(blockedLeak(input, { contactShared })?.code ?? null), 250);
    return () => clearTimeout(timer);
  }, [input, contactShared]);
  const [showChat, setShowChat] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const selectedRef = useRef<CaptainGuestConversationDTO | null>(null);
  selectedRef.current = selected;
  const queryClient = useQueryClient();

  /** Konuşma listesi; açık konuşmanın başlığı (durum, e-posta) da tazelenir. Hata fırlatır. */
  const fetchConversations = useCallback(async () => {
    const data = await api.listGuestConversations();
    setConversations(data.conversations);
    setSelected((open) => (open ? data.conversations.find((c) => c.id === open.id) ?? open : open));
    setError(null);
  }, []);

  /**
   * Açık konuşmanın mesajları (sunucu bunları okundu sayar). Hata fırlatır.
   * O sırada gönderilmekte olan mesaj listede kalır.
   */
  const fetchMessages = useCallback(async (id: string) => {
    const data = await api.getGuestMessages(id);
    if (selectedRef.current?.id !== id) return; // bu arada başka konuşmaya geçildi
    setMessages((shown) => [
      ...data.messages,
      ...shown.filter((m) => m.id.startsWith("temp-") && m.conversationId === id),
    ]);
  }, []);

  useEffect(() => {
    fetchConversations()
      .catch((err) => setError(err instanceof ApiError ? err.message : "Mesajlar yüklenemedi"))
      .finally(() => setLoading(false));
  }, [fetchConversations]);

  // Yeni mesaj anında düşsün: birkaç saniyede bir "değişen var mı?" diye sorulur,
  // yalnızca değişince açık konuşma, liste ve üstteki sayaç yeniden yüklenir.
  useInboxPulse({
    pulse: async () => {
      const state = await api.guestInboxPulse();
      return `${state.at}|${state.count}|${state.unread}`;
    },
    onChange: async () => {
      const open = selectedRef.current;
      // Önce mesajlar: açık konuşma okundu sayılır, liste de bunu doğru gösterir.
      if (open) await fetchMessages(open.id);
      await fetchConversations();
      void queryClient.invalidateQueries({ queryKey: ["header-guest-unread"] });
    },
  });

  // Yeni mesaj gelince, en alttaysan görünüm de iner; eski mesajları okuyorsan yerinde kalır.
  const shownCount = useRef(0);
  useEffect(() => {
    if (messages.length > shownCount.current && nearBottom.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    shownCount.current = messages.length;
  }, [messages.length]);

  const openConversation = async (conv: CaptainGuestConversationDTO) => {
    selectedRef.current = conv;
    nearBottom.current = true;
    setSelected(conv);
    setSendError(null);
    setShowChat(true);
    setConversations((cs) =>
      cs.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
    );
    try {
      await fetchMessages(conv.id);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
      void queryClient.invalidateQueries({ queryKey: ["header-guest-unread"] });
    } catch {
      setMessages([]);
    }
  };

  const send = async () => {
    const content = input.trim();
    if (!selected || !content) return;
    setSending(true);
    setSendError(null);
    setInput("");
    const temp: GuestMessageDTO = {
      id: `temp-${Date.now()}`,
      conversationId: selected.id,
      senderType: GuestSenderType.CAPTAIN,
      senderName: "Siz",
      content,
      attachmentUrl: null,
      isRead: true,
      createdAt: new Date().toISOString(),
    };
    nearBottom.current = true;
    setMessages((m) => [...m, temp]);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 40);
    try {
      const data = await api.sendGuestMessage(selected.id, content);
      // Bu arada liste yenilendiyse gerçek mesaj zaten gelmiştir: geçici olan yalnızca çıkarılır.
      setMessages((m) =>
        m.some((msg) => msg.id === data.message.id)
          ? m.filter((msg) => msg.id !== temp.id)
          : m.map((msg) => (msg.id === temp.id ? data.message : msg))
      );
      setConversations((cs) =>
        cs.map((c) =>
          c.id === selected.id
            ? { ...c, lastMessage: content, lastAt: new Date().toISOString() }
            : c
        )
      );
    } catch (err) {
      setMessages((m) => m.filter((msg) => msg.id !== temp.id));
      setInput(content);
      setSendError(err instanceof ApiError ? err.message : "Mesaj gönderilemedi. Tekrar dene.");
    } finally {
      setSending(false);
    }
  };

  const filtered = conversations.filter((c) => {
    const q = search.toLowerCase();
    return (
      c.guestName.toLowerCase().includes(q) ||
      (c.boat?.name.toLowerCase().includes(q) ?? false) ||
      (c.lastMessage?.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className={`cp-msg${selected && showChat ? " is-chat" : ""}`}>
      {/* Sol: konuşma listesi */}
      <div className={`cp-msg-list ${selected && showChat ? "hidden md:flex" : "flex"}`}>
        <div className="cp-msg-search">
          <Icon name="search" />
          <Input
            type="text"
            placeholder="Ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="cp-msg-items">
          {loading ? (
            <div className="cp-msg-state">
              <SkeletonRows count={2} />
            </div>
          ) : error ? (
            <div className="cp-msg-state">
              <Alert variant="danger">{error}</Alert>
            </div>
          ) : filtered.length === 0 ? (
            <div className="cp-msg-state">
              <EmptyState title="Henüz mesaj yok" />
            </div>
          ) : (
            filtered.map((conv) => (
              <button
                key={conv.id}
                onClick={() => openConversation(conv)}
                className={`cp-msg-item${selected?.id === conv.id ? " is-active" : ""}${conv.unreadCount > 0 ? " is-unread" : ""}`}
              >
                <span className="cp-msg-avatar">{initials(conv.guestName)}</span>
                <span className="cp-msg-item-main">
                  <span className="cp-msg-item-top">
                    <span className="cp-msg-name cp-truncate">{conv.guestName}</span>
                    <span className="cp-msg-time">{formatTime(conv.lastAt)}</span>
                  </span>
                  {conv.boat && <span className="cp-msg-boat cp-truncate">{conv.boat.name}</span>}
                  <span className="cp-msg-preview-row">
                    <span className="cp-msg-preview cp-truncate">
                      {conv.lastMessage ?? "Konuşma başladı"}
                    </span>
                    {conv.unreadCount > 0 && <Count value={conv.unreadCount} exact />}
                  </span>
                  {conv.booking && (
                    <StatusTag tone={BOOKING_STATUS_TONE[conv.booking.status] ?? "neutral"}>
                      {statusLabel(conv.booking.status)}
                    </StatusTag>
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Sağ: konuşma */}
      <div className={`cp-msg-thread ${selected && showChat ? "flex" : "hidden md:flex"}`}>
        {!selected ? (
          <div className="cp-msg-empty">
            <EmptyState title="Bir konuşma seç" text="Misafirlerinle iletişime geç" />
          </div>
        ) : (
          <>
            <div className="cp-msg-head">
              <button
                onClick={() => setShowChat(false)}
                className="cp-icon-btn cp-msg-back md:hidden"
                aria-label="Geri"
              >
                <Icon name="arrow-left" />
              </button>
              <span className="cp-msg-avatar">{initials(selected.guestName)}</span>
              <div className="cp-msg-head-main">
                <p className="cp-msg-head-name cp-truncate">{selected.guestName}</p>
                {/* E-posta yalnızca kesinleşen rezervasyonda gelir (API böyle verir). */}
                {selected.guestEmail ? (
                  <p className="cp-msg-head-mail cp-truncate">{selected.guestEmail}</p>
                ) : selected.booking &&
                  (selected.booking.status === BookingStatus.PENDING ||
                    selected.booking.status === BookingStatus.OFFERED) ? (
                  <p className="cp-msg-head-mail cp-truncate">
                    Telefon ve e-posta, rezervasyon onaylanınca görünür.
                  </p>
                ) : null}
              </div>
              <ConversationSafety
                key={selected.id}
                conversationId={selected.id}
                guestName={selected.guestName}
                blocked={selected.blockedByMe}
                onChanged={fetchConversations}
              />
            </div>

            {selected.booking && (
              <div className="cp-msg-booking">
                <Icon name="clock" />
                <span className="cp-msg-booking-text">
                  {selected.boat?.name ? `${selected.boat.name} · ` : ""}
                  {new Date(selected.booking.startDate).toLocaleDateString("tr-TR")} –{" "}
                  {new Date(selected.booking.endDate).toLocaleDateString("tr-TR")}
                </span>
                <StatusTag tone={BOOKING_STATUS_TONE[selected.booking.status] ?? "neutral"}>
                  {statusLabel(selected.booking.status)}
                </StatusTag>
              </div>
            )}

            <div
              className="cp-msg-stream"
              ref={streamRef}
              onScroll={() => {
                const el = streamRef.current;
                if (el) nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
              }}
            >
              {messages.map((msg) => {
                const isCapt = msg.senderType === GuestSenderType.CAPTAIN;
                if (msg.senderType === GuestSenderType.SYSTEM) {
                  return (
                    <p key={msg.id} className="cp-msg-system">
                      {msg.content}
                    </p>
                  );
                }
                return (
                  <div key={msg.id} className={`cp-msg-line${isCapt ? " is-mine" : ""}`}>
                    {!isCapt && (
                      <span className="cp-msg-avatar cp-msg-avatar--sm">{initials(msg.senderName)}</span>
                    )}
                    <div className="cp-msg-bubble-wrap">
                      <div className="cp-msg-bubble">{msg.content}</div>
                      <span className="cp-msg-bubble-time">{formatTime(msg.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div className="cp-msg-foot">
              {selected.blockedByMe ? (
                <p className="cp-msg-blocked">
                  Bu misafiri engelledin. Yazmak için üstteki menüden engeli kaldır.
                </p>
              ) : (
                <>
                  {sendError ? (
                    <p className="cp-error" role="alert">
                      {sendError}
                    </p>
                  ) : leak ? (
                    <Alert variant="warning" className="cp-msg-leak" role="status">
                      {LEAK_BLOCK_TEXT[leak]}
                    </Alert>
                  ) : null}
                  <div className="cp-msg-compose">
                    <div className="cp-msg-compose-field">
                      <textarea
                        rows={1}
                        placeholder="Mesaj yaz..."
                        value={input}
                        onChange={(e) => {
                          setInput(e.target.value);
                          setSendError(null);
                          e.target.style.height = "auto";
                          e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void send();
                          }
                        }}
                      />
                    </div>
                    <Button
                      variant="primary"
                      size="icon"
                      icon="arrow-right"
                      onClick={() => void send()}
                      disabled={!input.trim() || sending}
                      aria-label="Gönder"
                    />
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <AppShell active="messages">
      <PageHeader title="Mesajlar" lead="Rezervasyon taleplerinden gelen misafir mesajları" />
      <MessagesContent />
    </AppShell>
  );
}
