"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, X, Minus, Send, Sparkles } from "lucide-react";
import { BooqLogo } from "@/components/brand/booq-logo";
import {
  blendHexOnBg,
  ensureReadableColor,
  getContrastText,
  hexToRgba,
} from "@/lib/booking-theme";

interface ChatMsg {
  sender: "visitor" | "assistant";
  content: string;
}

interface AiReceptionistWidgetProps {
  businessSlug: string;
  businessName: string;
  primaryColor?: string;
  accentColor?: string;
  pageBgColor?: string;
  avatarUrl?: string | null;
  receptionistName: string;
  welcomeMessage: string;
  suggestedQuestions: string[];
}

export function AiReceptionistWidget({
  businessSlug,
  businessName,
  primaryColor = "#78B957",
  pageBgColor = "#F7F9F6",
  avatarUrl = null,
  receptionistName,
  welcomeMessage,
  suggestedQuestions,
}: AiReceptionistWidgetProps) {
  const storageKey = `booq_chat_${businessSlug}`;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    { sender: "assistant", content: welcomeMessage },
  ]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [visitorId] = useState<string>(() =>
    typeof window !== "undefined"
      ? sessionStorage.getItem("booq_visitor_id") ||
        (() => {
          const id = `vis_${Math.random().toString(36).slice(2, 10)}`;
          sessionStorage.setItem("booq_visitor_id", id);
          return id;
        })()
      : "vis_ssr"
  );
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [mounted, setMounted] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Restore conversation across page navigation
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          setMessages(parsed.messages);
        }
        if (parsed.conversationId) setConversationId(parsed.conversationId);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ messages, conversationId })
      );
    } catch {
      // ignore
    }
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, conversationId, storageKey, open]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    const nextHistory: ChatMsg[] = [
      ...messages,
      { sender: "visitor", content: trimmed },
    ];
    setMessages(nextHistory);
    setInput("");
    setTyping(true);

    try {
      const res = await fetch("/api/public/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: businessSlug,
          message: trimmed,
          visitorId,
          conversationId,
          history: nextHistory.slice(-10),
        }),
      });
      const data = await res.json();
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          sender: "assistant",
          content:
            data.reply ||
            `I'm here to help with ${businessName}. Feel free to pick a service and time on the page!`,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: "assistant",
          content:
            "I had trouble connecting just now. Please try again or use the booking form on this page.",
        },
      ]);
    } finally {
      setTyping(false);
    }
  }

  if (!mounted || typeof document === "undefined") return null;

  // Use the landing page's selected primary button color for the chatbot
  const botBg = primaryColor || "#78B957";
  const botFg = getContrastText(botBg);
  const botMutedFg = hexToRgba(botFg, 0.85);
  const chipBg = blendHexOnBg(botBg, 0.14, "#F7F9F6");
  const chipText = ensureReadableColor(botBg, chipBg, "#17251B");

  return createPortal(
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[90] flex flex-col items-end">
      {open && (
        <div className="booq-modal-panel mb-3 flex h-[min(500px,78dvh)] w-[calc(100vw-1.5rem)] sm:w-[355px] flex-col overflow-hidden rounded-[16px] border border-[#E3E9E1] bg-white shadow-2xl">
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3.5"
            style={{ backgroundColor: botBg, color: botFg }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/30 bg-white">
                {avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={avatarUrl}
                    alt={receptionistName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="p-1">
                    <BooqLogo variant="mascot" size="sm" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-heading text-sm font-bold">
                  {receptionistName}
                </p>
                <p
                  className="flex items-center gap-1.5 text-[11px]"
                  style={{ color: botMutedFg }}
                >
                  <span className="h-2 w-2 rounded-full bg-[#A9D48F]" /> Online
                  now
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 transition-opacity hover:opacity-75 cursor-pointer"
                style={{ color: botFg }}
                aria-label="Minimize chat"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 transition-opacity hover:opacity-75 cursor-pointer"
                style={{ color: botFg }}
                aria-label="Close chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#F7F9F6] p-4"
          >
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${
                  m.sender === "visitor" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-[12px] px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.sender === "visitor"
                      ? ""
                      : "border border-[#E3E9E1] bg-white text-[#17251B]"
                  }`}
                  style={
                    m.sender === "visitor"
                      ? { backgroundColor: botBg, color: botFg }
                      : undefined
                  }
                >
                  {m.content}
                </div>
              </div>
            ))}

            {typing && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-[12px] border border-[#E3E9E1] bg-white px-3.5 py-2.5 text-xs text-[#69766B]">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse text-[#78B957]" />
                  Typing...
                </div>
              </div>
            )}

            {/* Suggested Starters */}
            {messages.length === 1 && suggestedQuestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    style={{
                      backgroundColor: chipBg,
                      borderColor: hexToRgba(botBg, 0.45),
                      color: chipText,
                    }}
                    className="rounded-full border px-3 py-1.5 text-[11px] font-medium transition-opacity hover:opacity-85 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-[#E3E9E1] bg-white p-3"
          >
            <input
              type="text"
              placeholder="Ask about services, hours, or book..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="h-9 flex-1 rounded-[8px] border border-[#E3E9E1] bg-[#F7F9F6] px-3 text-xs text-[#17251B] focus:border-[#78B957] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={typing || !input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] transition-opacity disabled:opacity-40 cursor-pointer"
              style={{ backgroundColor: botBg, color: botFg }}
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex h-12 w-12 sm:h-14 sm:w-auto items-center justify-center gap-2.5 rounded-full border sm:px-5 text-sm font-semibold shadow-lg transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
        style={{
          backgroundColor: botBg,
          color: botFg,
          borderColor: hexToRgba(getContrastText(pageBgColor), 0.16),
        }}
        aria-label="Open virtual receptionist"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">Chat with us</span>
      </button>
    </div>,
    document.body
  );
}
