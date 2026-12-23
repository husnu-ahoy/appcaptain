"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationDetailDTO, MessageDTO } from "@ahoy/shared";
import { AppShell } from "../../../components/layout/AppShell";
import { Alert, Button, PageHeader, SkeletonRows, StatusTag, TextLink } from "../../../components/ds";
import { api, ApiError } from "../../../lib/api";
import { useMessagingSocket } from "../../../lib/hooks/useMessagingSocket";
import { MessageSenderType } from "@ahoy/shared";

function formatTime(value: string | Date): string {
  return new Date(value).toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ChatContent({ conversationId }: { conversationId: string }) {
  const [conversation, setConversation] = useState<ConversationDetailDTO | null>(null);
  const [messages, setMessages] = useState<MessageDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { connected, joinConversation, leaveConversation, sendMessage, markRead, onNewMessage } =
    useMessagingSocket(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [{ conversation: detail }, page] = await Promise.all([
          api.getConversation(conversationId),
          api.getMessages(conversationId),
        ]);
        if (!active) return;
        setConversation(detail);
        setMessages(page.items.length > 0 ? page.items : detail.messages);
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : "Sohbet yüklenemedi");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [conversationId]);

  useEffect(() => {
    if (!connected) return;
    let cleanup: (() => void) | undefined;
    void joinConversation(conversationId).then((ok) => {
      if (!ok) return;
      cleanup = onNewMessage((message) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message];
        });
      });
    });
    return () => {
      cleanup?.();
      leaveConversation(conversationId);
    };
  }, [conversationId, connected, joinConversation, leaveConversation, onNewMessage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const lastCustomer = [...messages].reverse().find((m) => m.senderType === MessageSenderType.CUSTOMER);
    if (lastCustomer && !lastCustomer.readAt) {
      markRead(conversationId, lastCustomer.id);
    }
  }, [messages, conversationId, markRead]);

  const handleSend = useCallback(async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setDraft("");
    try {
      const message = connected
        ? await sendMessage(conversationId, body)
        : (await api.sendMessage(conversationId, body)).message;
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
    } catch (err) {
      setDraft(body);
      setError(err instanceof Error ? err.message : "Mesaj gönderilemedi");
    } finally {
      setSending(false);
    }
  }, [conversationId, connected, draft, sendMessage, sending]);

  if (loading) {
    return <SkeletonRows count={3} />;
  }

  if (error && !conversation) {
    return <Alert variant="danger">{error}</Alert>;
  }

  return (
    <>
      <PageHeader
        eyebrow={<TextLink href="/mesajlar">← Mesajlara dön</TextLink>}
        title={conversation?.customerName ?? "Sohbet"}
        lead={conversation?.boatTitle}
        actions={
          !connected ? <StatusTag tone="warning">Canlı bağlantı yok — REST yedek modu</StatusTag> : null
        }
      />

      <div className="cp-msg cp-msg--single">
        <div className="cp-msg-thread">
          <div className="cp-msg-stream">
            {messages.map((message) => {
              const mine = message.senderType === MessageSenderType.CAPTAIN;
              return (
                <div key={message.id} className={`cp-msg-line cp-msg-line--wide${mine ? " is-mine" : ""}`}>
                  <div className="cp-msg-bubble">
                    <p>{message.body}</p>
                    <p className="cp-msg-bubble-time">{formatTime(message.createdAt)}</p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <div className="cp-msg-foot">
            {error ? <p className="cp-error">{error}</p> : null}
            <div className="cp-msg-compose">
              <div className="cp-msg-compose-field">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  rows={2}
                  placeholder="Mesajınızı yazın…"
                />
              </div>
              <Button onClick={() => void handleSend()} disabled={sending || !draft.trim()}>
                Gönder
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default function ConversationPage() {
  const params = useParams<{ id: string }>();
  const conversationId = params.id;

  return (
    <AppShell active="messages">
      <ChatContent conversationId={conversationId} />
    </AppShell>
  );
}
