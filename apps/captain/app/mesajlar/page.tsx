"use client";

import { useEffect, useRef, useState } from "react";
import {
  BOOKING_STATUS_LABELS,
  GuestSenderType,
  type BookingStatus,
  type GuestConversationDTO,
  type GuestMessageDTO,
} from "@ahoy/shared";
import { AppShell } from "../../components/layout/AppShell";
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

function MessagesContent() {
  const [conversations, setConversations] = useState<GuestConversationDTO[]>([]);
  const [selected, setSelected] = useState<GuestConversationDTO | null>(null);
  const [messages, setMessages] = useState<GuestMessageDTO[]>([]);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showChat, setShowChat] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = async () => {
    try {
      const data = await api.listGuestConversations();
      setConversations(data.conversations);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Mesajlar yüklenemedi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConversations();
  }, []);

  const openConversation = async (conv: GuestConversationDTO) => {
    setSelected(conv);
    setShowChat(true);
    setConversations((cs) =>
      cs.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
    );
    try {
      const data = await api.getGuestMessages(conv.id);
      setMessages(data.messages);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
    } catch {
      setMessages([]);
    }
  };

  const send = async () => {
    const content = input.trim();
    if (!selected || !content) return;
    setSending(true);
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
    setMessages((m) => [...m, temp]);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 40);
    try {
      const data = await api.sendGuestMessage(selected.id, content);
      setMessages((m) => m.map((msg) => (msg.id === temp.id ? data.message : msg)));
      setConversations((cs) =>
        cs.map((c) =>
          c.id === selected.id
            ? { ...c, lastMessage: content, lastAt: new Date().toISOString() }
            : c
        )
      );
    } catch {
      setMessages((m) => m.filter((msg) => msg.id !== temp.id));
      setInput(content);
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
                <p className="cp-msg-head-mail cp-truncate">{selected.guestEmail}</p>
              </div>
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

            <div className="cp-msg-stream">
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
              <div className="cp-msg-compose">
                <div className="cp-msg-compose-field">
                  <textarea
                    rows={1}
                    placeholder="Mesaj yaz..."
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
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
