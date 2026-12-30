// client/src/components/FAQChatbot.jsx
import React, { useEffect, useRef, useState } from "react";
import { API } from "../api";

const STORAGE_KEY = "saasc_faq_chat_history";

const CATEGORY_META = {
  all: { label: "All Topics", icon: "✨" },
  experiments: { label: "Experiments", icon: "🧪" },
  procedures: { label: "Procedures", icon: "📋" },
  equipment: { label: "Tools & Simulators", icon: "⚙️" },
  theory: { label: "Theory", icon: "💡" },
  troubleshooting: { label: "Troubleshooting", icon: "🔧" }
};

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function createWelcomeMessage(user) {
  const greeting = user?.name ? `Hi ${user.name.split(" ")[0]}!` : "Hi there!";
  return {
    id: "welcome",
    sender: "bot",
    text:
      `${greeting} I'm the SAASC Virtual Lab AI Assistant.\n` +
      "Ask me about lab experiments, procedures, simulators, CS theory, or troubleshooting. " +
      "My answers come strictly from the verified Virtual Lab FAQ knowledge base.",
    category: null,
    matched: true,
    time: nowTime()
  };
}

function BotAvatar({ size = "sm" }) {
  const dim = size === "lg" ? "w-10 h-10" : "w-7 h-7";
  return (
    <img
      src="/ai-chatbot-logo.jpg"
      alt="AI Assistant"
      className={`${dim} rounded-full object-cover shrink-0 shadow-md ring-2 ring-white`}
    />
  );
}

function UserAvatar() {
  return (
    <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-ice to-sky-500 text-heavy flex items-center justify-center shrink-0 shadow-sm ring-2 ring-white">
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    </div>
  );
}

export default function FAQChatbot({ user }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeCategory, setActiveCategory] = useState("all");
  const [categories, setCategories] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [createWelcomeMessage(user)];
  });

  const scrollRef = useRef(null);
  const conversationRef = useRef(null);
  const inputRef = useRef(null);
  const catBarRef = useRef(null);

  const hasConversation = messages.some((m) => m.sender === "user");

  // Allow desktop vertical mouse wheel to scroll the category bar horizontally
  useEffect(() => {
    const el = catBarRef.current;
    if (!open || !el) return;
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [open, categories.length]);

  function scrollCategories(dir) {
    if (!catBarRef.current) return;
    catBarRef.current.scrollBy({ left: dir * 140, behavior: "smooth" });
  }

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {}
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    API.getFaqs(activeCategory)
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data.categories)) setCategories(data.categories);
        if (Array.isArray(data.suggested)) setSuggestions(data.suggested);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, activeCategory]);

  useEffect(() => {
    if (!open || !scrollRef.current) return;
    if (hasConversation) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth"
      });
    } else {
      scrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [messages, busy, open, hasConversation]);

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 140);
    }
  }, [open]);

  async function sendQuestion(text) {
    const q = String(text || "").trim();
    if (!q || busy) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: q,
      time: nowTime()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setBusy(true);

    try {
      const [res] = await Promise.all([
        API.askFaq(q),
        new Promise((resolve) => setTimeout(resolve, 480))
      ]);
      const botMsg = {
        id: `b-${Date.now()}`,
        sender: "bot",
        text: res.answer,
        category: res.category,
        matched: res.matched,
        time: nowTime()
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "Unable to reach the FAQ service right now. Please verify the backend server (port 5000) is running and try again.",
          category: "troubleshooting",
          matched: false,
          time: nowTime()
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  function selectSuggestion(questionText) {
    setInput(questionText);
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        const len = questionText.length;
        inputRef.current.setSelectionRange(len, len);
      }
    }, 0);
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendQuestion(input);
  }

  function handleClearChat() {
    const fresh = [createWelcomeMessage(user)];
    setMessages(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {}
  }

  return (
    <>
      {/* Chat Window */}
      {open && (
        <section
          aria-label="Virtual Lab FAQ Chatbot"
          className="animate-chat-pop fixed bottom-20 right-4 sm:right-5 z-40 w-[calc(100vw-2rem)] sm:w-[400px] h-[550px] max-h-[80vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        >
          {/* Gradient Header with Decorative Graphic */}
          <div className="relative bg-gradient-to-r from-heavy via-[#3e4254] to-violet text-white px-4 py-3 flex items-center justify-between shrink-0 overflow-hidden">
            <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute right-12 -bottom-8 w-16 h-16 rounded-full bg-ice/15 pointer-events-none" />

            <div className="relative flex items-center gap-2.5 min-w-0">
              <BotAvatar size="lg" />
              <div className="min-w-0">
                <div className="text-sm font-extrabold leading-tight truncate flex items-center gap-1.5">
                  Virtual Lab AI Assistant
                </div>
                <div className="text-[11px] text-ice flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                  </span>
                  Verified FAQ Knowledge Base
                </div>
              </div>
            </div>

            <div className="relative flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleClearChat}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold transition"
                title="Clear chat history"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-white/20 text-lg leading-none flex items-center justify-center transition"
                aria-label="Close chatbot"
              >
                ×
              </button>
            </div>
          </div>

          {/* Category Filter Bar (mouse wheel + arrows + touch scroll) */}
          {categories.length > 0 && (
            <div className="relative bg-white border-b border-slate-200 flex items-center shrink-0">
              <button
                type="button"
                onClick={() => scrollCategories(-1)}
                aria-label="Scroll topics left"
                title="Scroll left"
                className="w-6 h-8 flex items-center justify-center text-heavy hover:text-violet hover:bg-freeze/70 transition shrink-0 text-base font-bold"
              >
                ‹
              </button>
              <div
                ref={catBarRef}
                className="flex-1 py-2 px-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth"
              >
                {categories.map((cat) => {
                  const active = activeCategory === cat.id;
                  const meta = CATEGORY_META[cat.id] || { label: cat.label, icon: "•" };
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition flex items-center gap-1 shrink-0 ${
                        active
                          ? "bg-violet text-white shadow-sm scale-[1.02]"
                          : "bg-freeze text-heavy hover:bg-lilac/50"
                      }`}
                    >
                      <span>{meta.icon}</span>
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => scrollCategories(1)}
                aria-label="Scroll topics right"
                title="Scroll right"
                className="w-6 h-8 flex items-center justify-center text-heavy hover:text-violet hover:bg-freeze/70 transition shrink-0 text-base font-bold"
              >
                ›
              </button>
            </div>
          )}

          {/* Scrollable Chat Body: Welcome + Suggested Questions scroll up when conversation starts */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3.5 bg-freeze/60">
            {/* Default AI Welcome + Suggested Questions (scrolls out of view once chatting) */}
            {messages
              .filter((m) => m.id === "welcome")
              .map((m) => (
                <div key={m.id} className="animate-msg-in flex items-end gap-2 justify-start">
                  <BotAvatar />
                  <div className="flex flex-col max-w-[82%] items-start">
                    <div className="rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs leading-relaxed shadow-sm bg-white text-heavy border border-slate-200">
                      <div className="whitespace-pre-line">{m.text}</div>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 px-1">{m.time}</span>
                  </div>
                </div>
              ))}

            {suggestions.length > 0 && (
              <div className="p-2.5 rounded-2xl bg-white/80 border border-slate-200/80 shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1">
                  <span>⚡</span>
                  <span>Suggested Questions (Click to edit &amp; send)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.slice(0, 4).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => selectSuggestion(s.question)}
                      className="text-left text-[11px] font-semibold px-2.5 py-1.5 rounded-xl bg-freeze/60 border border-slate-200 text-heavy hover:border-violet hover:text-violet hover:bg-white hover:-translate-y-0.5 transition-all shadow-sm"
                    >
                      {s.question}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Active Conversation (takes full height once started so intro scrolls up) */}
            {hasConversation && (
              <div ref={conversationRef} className="min-h-full space-y-3.5 pt-1">
                {messages
                  .filter((m) => m.id !== "welcome")
                  .map((m) => {
                    const isUser = m.sender === "user";
                    const catMeta = m.category ? CATEGORY_META[m.category] : null;
                    return (
                      <div
                        key={m.id}
                        className={`animate-msg-in flex items-end gap-2 ${isUser ? "justify-end" : "justify-start"}`}
                      >
                        {!isUser && <BotAvatar />}

                        <div className={`flex flex-col max-w-[80%] ${isUser ? "items-end" : "items-start"}`}>
                          <div
                            className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                              isUser
                                ? "bg-gradient-to-br from-violet to-indigo-600 text-white rounded-br-sm"
                                : "bg-white text-heavy border border-slate-200 rounded-bl-sm"
                            }`}
                          >
                            {!isUser && (m.category || m.matched === false) && (
                              <div className="mb-1.5 flex items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide inline-flex items-center gap-1 ${
                                    m.matched === false
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-lilac/60 text-heavy"
                                  }`}
                                >
                                  <span>{m.matched === false ? "⚠️" : catMeta?.icon || "📘"}</span>
                                  <span>
                                    {m.matched === false
                                      ? "No Exact FAQ Match"
                                      : catMeta?.label || m.category}
                                  </span>
                                </span>
                              </div>
                            )}
                            <div className="whitespace-pre-line">{m.text}</div>
                          </div>
                          <span className="text-[10px] text-slate-400 mt-1 px-1">{m.time}</span>
                        </div>

                        {isUser && <UserAvatar />}
                      </div>
                    );
                  })}

                {busy && (
                  <div className="animate-msg-in flex items-end gap-2 justify-start">
                    <BotAvatar />
                    <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-slate-500 shadow-sm flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-violet">Searching FAQs</span>
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-violet animate-bounce" />
                        <span className="w-1.5 h-1.5 rounded-full bg-violet animate-bounce" style={{ animationDelay: "120ms" }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-violet animate-bounce" style={{ animationDelay: "240ms" }} />
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form onSubmit={handleSubmit} className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about labs, 8085, SQL, errors..."
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300 bg-freeze/40 focus:bg-white focus:outline-none focus:border-violet transition"
              disabled={busy}
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet to-indigo-600 text-white text-xs font-bold hover:opacity-95 active:scale-95 disabled:opacity-40 transition shrink-0 flex items-center gap-1 shadow-sm"
            >
              <span>Send</span>
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </button>
          </form>
        </section>
      )}

      {/* Compact Circular Floating Bot Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close FAQ Chatbot" : "Open FAQ Chatbot"}
        title={open ? "Close FAQ Chatbot" : "Lab FAQ AI"}
        className="fixed bottom-4 right-4 z-40 w-12 h-12 rounded-full bg-gradient-to-r from-violet to-indigo-600 text-white shadow-xl hover:shadow-2xl hover:scale-110 active:scale-95 transition-all flex items-center justify-center border-2 border-white p-0"
      >
        {!open && (
          <span className="absolute -inset-1 rounded-full bg-violet/30 animate-ping pointer-events-none" />
        )}
        <span className="relative w-full h-full flex items-center justify-center rounded-full overflow-hidden">
          {open ? (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <img
              src="/ai-chatbot-logo.jpg"
              alt="Lab FAQ AI"
              className="w-full h-full object-cover"
            />
          )}
        </span>
      </button>
    </>
  );
}
