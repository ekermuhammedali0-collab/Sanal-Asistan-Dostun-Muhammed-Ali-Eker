import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  Mic, Square, Clock, StickyNote, Calendar, Trash2, X, Globe,
  Settings, Send, Sun, Moon, Volume2, RotateCcw, Cloud, Calculator,
} from "lucide-react";

// ---------- Helpers ----------
function formatTime(date, lang) {
  return date.toLocaleTimeString(lang === "tr-TR" ? "tr-TR" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatDate(date, lang) {
  if (lang === "tr-TR") {
    return date.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }
  return date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

// Basit ve güvenli aritmetik ifade çözücü (eval kullanmadan)
function safeCalculate(expr) {
  const cleaned = expr.replace(/[^0-9+\-*/().,%\s]/g, "").replace(/,/g, ".");
  if (!cleaned.trim()) return null;
  try {
    const tokens = cleaned.match(/(\d+\.?\d*|\+|\-|\*|\/|\(|\)|%)/g);
    if (!tokens) return null;
    // Basit shunting-yard ile güvenli değerlendirme
    const outputQ = [];
    const opStack = [];
    const prec = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2 };
    for (const tok of tokens) {
      if (/^\d/.test(tok)) outputQ.push(parseFloat(tok));
      else if (tok === "(") opStack.push(tok);
      else if (tok === ")") {
        while (opStack.length && opStack[opStack.length - 1] !== "(") outputQ.push(opStack.pop());
        opStack.pop();
      } else {
        while (opStack.length && prec[opStack[opStack.length - 1]] >= prec[tok] && opStack[opStack.length - 1] !== "(") {
          outputQ.push(opStack.pop());
        }
        opStack.push(tok);
      }
    }
    while (opStack.length) outputQ.push(opStack.pop());

    const stack = [];
    for (const t of outputQ) {
      if (typeof t === "number") stack.push(t);
      else {
        const b = stack.pop();
        const a = stack.pop();
        let r;
        if (t === "+") r = a + b;
        else if (t === "-") r = a - b;
        else if (t === "*") r = a * b;
        else if (t === "/") r = a / b;
        else if (t === "%") r = a % b;
        stack.push(r);
      }
    }
    const result = stack[0];
    if (typeof result !== "number" || Number.isNaN(result) || !Number.isFinite(result)) return null;
    return Math.round(result * 10000) / 10000;
  } catch {
    return null;
  }
}

function extractMathExpression(text) {
  // "23 çarpı 17 kaç eder", "12 + 8 nedir", "100 bölü 4" gibi ifadeleri normalize et
  let t = text.toLowerCase();
  t = t
    .replace(/çarpı|carpi|kere|times|multiplied by/g, "*")
    .replace(/bölü|bolu|divided by/g, "/")
    .replace(/artı|arti|plus/g, "+")
    .replace(/eksi|minus/g, "-")
    .replace(/yüzde|percent/g, "%");
  const m = t.match(/[\d.,]+\s*[\+\-\*\/%]\s*[\d.,]+(\s*[\+\-\*\/%]\s*[\d.,]+)*/);
  return m ? m[0] : null;
}

// ---------- Theme tokens ----------
const THEMES = {
  dark: {
    bg: "#0B0E14",
    panel: "#161B26",
    panelAlt: "#1E2532",
    border: "#232A38",
    borderSoft: "#2A3140",
    text: "#F5F3EE",
    textDim: "#9CA3AF",
    textFaint: "#6B7280",
    accent: "#4ADE9A",
    accentSoft: "#4ADE9A22",
    warn: "#F2C572",
    error: "#F2877A",
  },
  light: {
    bg: "#F6F4EF",
    panel: "#FFFFFF",
    panelAlt: "#ECE9E1",
    border: "#E2DED3",
    borderSoft: "#D8D3C5",
    text: "#1C1B18",
    textDim: "#5B5848",
    textFaint: "#8A8676",
    accent: "#1F9D6B",
    accentSoft: "#1F9D6B1A",
    warn: "#B6791A",
    error: "#C44C3E",
  },
};

// ---------- Dotted ring orb ----------
function Orb({ state, level, theme }) {
  const dotCount = 28;
  const radius = 88;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (state === "idle") return;
    let raf;
    const animate = () => {
      setTick((t) => t + 1);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  const colorByState = {
    idle: theme.textFaint,
    listening: theme.accent,
    thinking: theme.warn,
    speaking: theme.accent,
  };
  const glow = colorByState[state] || theme.textFaint;
  const time = tick * 0.07;
  const thinkingPulse = state === "thinking" ? (Math.sin(time * 1.4) * 0.5 + 0.5) * 0.6 + 0.25 : 0;
  const lvl = state === "thinking" ? thinkingPulse : (level || 0);

  const dots = Array.from({ length: dotCount }, (_, i) => {
    const angle = (i / dotCount) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    const phase = (i / dotCount) * Math.PI * 2;
    const active = state === "speaking" || state === "listening" || state === "thinking";
    const ripple = active ? Math.sin(phase * 3 + time) * 0.5 + 0.5 : 0;
    const sizeBoost = state === "idle" ? 0 : lvl * 7 + ripple * lvl * 5;
    const dotSize = 5 + sizeBoost;
    const opacity = state === "idle" ? 0.35 : 0.5 + lvl * 0.5 * (0.6 + ripple * 0.4);

    return { x, y, dotSize, opacity };
  });

  return (
    <div className="relative flex items-center justify-center" style={{ width: 220, height: 220 }}>
      {dots.map((d, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: d.dotSize,
            height: d.dotSize,
            background: glow,
            opacity: d.opacity,
            transform: `translate(${d.x}px, ${d.y}px)`,
            boxShadow: state === "idle" ? "none" : `0 0 ${4 + lvl * 8}px ${glow}99`,
            transition: "width 80ms ease-out, height 80ms ease-out, opacity 80ms ease-out, background 250ms ease",
            left: "50%",
            top: "50%",
            marginLeft: -d.dotSize / 2,
            marginTop: -d.dotSize / 2,
          }}
        />
      ))}
      <div
        className="absolute rounded-full flex items-center justify-center"
        style={{
          width: 92,
          height: 92,
          background: theme.panel,
          border: `1.5px solid ${glow}88`,
          boxShadow: state === "idle" ? "none" : `0 0 28px ${glow}55`,
          transition: "box-shadow 200ms ease, border-color 200ms ease",
        }}
      >
        <div className="rounded-full" style={{ width: 10, height: 10, background: glow, boxShadow: `0 0 10px ${glow}` }} />
      </div>
    </div>
  );
}

// ---------- Main App ----------
export default function DostunApp() {
  const [lang, setLang] = useState("tr-TR");
  const [themeName, setThemeName] = useState("dark");
  const [voiceURI, setVoiceURI] = useState("");
  const [availableVoices, setAvailableVoices] = useState([]);
  const [assistState, setAssistState] = useState("idle");
  const [level, setLevel] = useState(0);
  const [transcript, setTranscript] = useState([]);
  const [interim, setInterim] = useState("");
  const [textInput, setTextInput] = useState("");
  const [notes, setNotes] = useState([]);
  const [showNotes, setShowNotes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [permissionError, setPermissionError] = useState("");
  const [supportError, setSupportError] = useState("");

  const theme = THEMES[themeName];

  const recognitionRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const scrollRef = useRef(null);
  const timersRef = useRef([]);
  const stoppedManually = useRef(false);

  // ---------- Persisted state load ----------
  useEffect(() => {
    (async () => {
      try {
        const result = await window.storage.get("dostun:notes", false);
        if (result && result.value) setNotes(JSON.parse(result.value));
      } catch {}
      try {
        const prefs = await window.storage.get("dostun:prefs", false);
        if (prefs && prefs.value) {
          const p = JSON.parse(prefs.value);
          if (p.theme) setThemeName(p.theme);
          if (p.lang) setLang(p.lang);
          if (p.voiceURI) setVoiceURI(p.voiceURI);
        }
      } catch {}
    })();
  }, []);

  const persistNotes = useCallback(async (next) => {
    try { await window.storage.set("dostun:notes", JSON.stringify(next), false); } catch {}
  }, []);

  const persistPrefs = useCallback(async (next) => {
    try { await window.storage.set("dostun:prefs", JSON.stringify(next), false); } catch {}
  }, []);

  useEffect(() => {
    persistPrefs({ theme: themeName, lang, voiceURI });
  }, [themeName, lang, voiceURI, persistPrefs]);

  // ---------- Available TTS voices ----------
  useEffect(() => {
    const loadVoices = () => {
      const synth = window.speechSynthesis;
      if (!synth) return;
      const voices = synth.getVoices();
      setAvailableVoices(voices);
    };
    loadVoices();
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Tarayıcı sesleri cinsiyet bilgisini standart bir alanla vermez; isimden tahmin ediyoruz
  const FEMALE_HINTS = ["female", "kadın", "kadin", "woman", "samantha", "victoria", "zira", "filiz", "yelda", "seda", "elif"];
  const MALE_HINTS = ["male", "erkek", "man", "ahmet", "fatih", "mehmet", "tolga", "burak", "daniel", "david", "alex"];

  const guessGender = (voice) => {
    const n = (voice.name || "").toLowerCase();
    if (FEMALE_HINTS.some((h) => n.includes(h))) return "female";
    if (MALE_HINTS.some((h) => n.includes(h))) return "male";
    return "unknown";
  };

  const matchingVoices = useMemo(() => {
    const prefix = lang.split("-")[0];
    const filtered = availableVoices.filter((v) => v.lang && v.lang.toLowerCase().startsWith(prefix));
    return filtered.length ? filtered : availableVoices;
  }, [availableVoices, lang]);

  useEffect(() => {
    if (!matchingVoices.length) return;
    if (matchingVoices.find((v) => v.voiceURI === voiceURI)) return;
    // Varsayılan: erkek olarak işaretli ilk ses, yoksa listedeki ilk ses
    const male = matchingVoices.find((v) => guessGender(v) === "male");
    setVoiceURI((male || matchingVoices[0]).voiceURI);
  }, [matchingVoices, voiceURI]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [transcript, interim]);

  // ---------- Audio level metering ----------
  const startMetering = useCallback((stream) => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        setLevel(Math.min(1, (sum / data.length / 255) * 2.2));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {}
  }, []);

  const stopMetering = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    setLevel(0);
  }, []);

  // ---------- Speech synthesis ----------
  const speakLevelRaf = useRef(null);
  const speakPulseRef = useRef(0);

  const speak = useCallback((text, onDone) => {
    try {
      const synth = window.speechSynthesis;
      if (!synth) { if (onDone) onDone(); return; }
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      const chosen = availableVoices.find((v) => v.voiceURI === voiceURI);
      if (chosen) utter.voice = chosen;
      utter.rate = 1.02;
      utter.pitch = 1.0;

      // Konuşma ritmine uyan görsel nabız: her kelime/ses sınırında kısa bir vuruş, aralarda doğal sönümleme
      const decayLoop = () => {
        speakPulseRef.current *= 0.86;
        setLevel(Math.max(0.18, speakPulseRef.current));
        speakLevelRaf.current = requestAnimationFrame(decayLoop);
      };

      utter.onstart = () => {
        setAssistState("speaking");
        speakPulseRef.current = 0.4;
        if (speakLevelRaf.current) cancelAnimationFrame(speakLevelRaf.current);
        decayLoop();
      };
      utter.onboundary = () => {
        speakPulseRef.current = 0.85 + Math.random() * 0.15;
      };
      utter.onend = () => {
        if (speakLevelRaf.current) cancelAnimationFrame(speakLevelRaf.current);
        speakLevelRaf.current = null;
        setLevel(0);
        setAssistState("idle");
        if (onDone) onDone();
      };
      utter.onerror = () => {
        if (speakLevelRaf.current) cancelAnimationFrame(speakLevelRaf.current);
        speakLevelRaf.current = null;
        setLevel(0);
        setAssistState("idle");
        if (onDone) onDone();
      };
      synth.speak(utter);
    } catch { if (onDone) onDone(); }
  }, [lang, voiceURI, availableVoices]);

  // ---------- Notes ----------
  const addNote = useCallback((text) => {
    setNotes((prev) => {
      const next = [{ id: Date.now().toString(), text, time: new Date().toISOString() }, ...prev];
      persistNotes(next);
      return next;
    });
  }, [persistNotes]);

  const deleteNote = useCallback((id) => {
    setNotes((prev) => { const next = prev.filter((n) => n.id !== id); persistNotes(next); return next; });
  }, [persistNotes]);

  const setReminderTimer = useCallback((seconds, label) => {
    const id = setTimeout(() => {
      const msg = lang === "tr-TR" ? `Zamanlayıcı doldu: ${label}` : `Timer done: ${label}`;
      setTranscript((prev) => [...prev, { role: "assistant", text: msg, time: new Date() }]);
      speak(msg);
    }, seconds * 1000);
    timersRef.current.push(id);
  }, [lang, speak]);

  const parseTurkishDuration = (text) => {
    const m = text.match(/(\d+)\s*(saniye|dakika|saat)/i);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    const unit = m[2].toLowerCase();
    if (unit.startsWith("saniye")) return n;
    if (unit.startsWith("dakika")) return n * 60;
    if (unit.startsWith("saat")) return n * 3600;
    return null;
  };
  const parseEnglishDuration = (text) => {
    const m = text.match(/(\d+)\s*(second|minute|hour)/i);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    const unit = m[2].toLowerCase();
    if (unit.startsWith("second")) return n;
    if (unit.startsWith("minute")) return n * 60;
    if (unit.startsWith("hour")) return n * 3600;
    return null;
  };

  // ---------- Weather (gerçek konum + arama gerektirir, burada basit fallback) ----------
  const getWeatherReply = useCallback(async () => {
    if (!navigator.geolocation) {
      return lang === "tr-TR"
        ? "Bu cihazda konum servisi yok, hava durumunu öğrenemiyorum."
        : "This device has no location service, so I can't check the weather.";
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const { latitude, longitude } = pos.coords;
            const res = await fetch(
              `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,wind_speed_10m`
            );
            const data = await res.json();
            const t = Math.round(data.current.temperature_2m);
            const wind = Math.round(data.current.wind_speed_10m);
            const code = data.current.weather_code;
            const desc = weatherCodeToText(code, lang);
            resolve(
              lang === "tr-TR"
                ? `Şu an hava ${t} derece, ${desc}. Rüzgar hızı saatte ${wind} kilometre.`
                : `It's currently ${t} degrees and ${desc}. Wind speed is ${wind} kilometers per hour.`
            );
          } catch {
            resolve(lang === "tr-TR" ? "Hava durumu bilgisine ulaşamadım." : "I couldn't fetch the weather right now.");
          }
        },
        () => {
          resolve(
            lang === "tr-TR"
              ? "Konum izni verilmedi, bu yüzden hava durumunu öğrenemiyorum."
              : "Location permission was denied, so I can't check the weather."
          );
        },
        { timeout: 6000 }
      );
    });
  }, [lang]);

  function weatherCodeToText(code, lang) {
    const trMap = { 0: "açık", 1: "az bulutlu", 2: "parçalı bulutlu", 3: "kapalı", 45: "sisli", 51: "hafif çiseleme", 61: "yağmurlu", 71: "karlı", 95: "fırtınalı" };
    const enMap = { 0: "clear", 1: "mostly clear", 2: "partly cloudy", 3: "overcast", 45: "foggy", 51: "light drizzle", 61: "rainy", 71: "snowy", 95: "stormy" };
    const map = lang === "tr-TR" ? trMap : enMap;
    return map[code] || (lang === "tr-TR" ? "değişken" : "variable");
  }

  // ---------- AI chat ----------
  const askAI = useCallback(async (userText, history) => {
    setAssistState("thinking");
    try {
      const sysPrompt =
        lang === "tr-TR"
          ? "Senin adın Dostun. Kullanıcının sesli asistanısın. Kısa, doğal, sohbet havasında ve sesli okunduğunda akıcı olacak şekilde Türkçe cevap ver. Liste veya markdown kullanma, düz konuşma cümleleri kur. Cevaplarını 2-3 cümle ile sınırla, gerekmedikçe uzatma. Sana 'seni kim yaptı', 'seni kim geliştirdi' veya benzer bir soru sorulursa, tam olarak şunu söyle: 'Ben Muhammed Ali Eker tarafından yapılmış bir sanal asistanım.'"
          : "Your name is Dostun (it means 'your friend' in Turkish). You are the user's voice assistant. Reply in English, in short natural spoken sentences suitable for being read aloud. No lists or markdown, just plain conversational sentences. Keep answers to 2-3 sentences unless more detail is clearly needed. If asked who made you, who created you, or who developed you, say exactly: 'I'm a virtual assistant made by Muhammed Ali Eker.'";
      const messages = [
        ...history.slice(-8).map((h) => ({ role: h.role === "assistant" ? "assistant" : "user", content: h.text })),
        { role: "user", content: userText },
      ];
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 400, system: sysPrompt, messages }),
      });
      const data = await response.json();
      const textBlock = (data.content || []).find((b) => b.type === "text");
      return textBlock ? textBlock.text : (lang === "tr-TR" ? "Üzgünüm, şu an cevap veremiyorum." : "Sorry, I can't respond right now.");
    } catch {
      return lang === "tr-TR" ? "Bağlantı sorunu oldu, tekrar dener misin?" : "There was a connection issue, can you try again?";
    }
  }, [lang]);

  // ---------- Command router ----------
  const handleUserUtterance = useCallback(async (text) => {
    if (!text || !text.trim()) return;
    const trimmed = text.trim();
    setTranscript((prev) => [...prev, { role: "user", text: trimmed, time: new Date() }]);
    const lower = trimmed.toLowerCase();

    const reply = (msg) => {
      setTranscript((prev) => [...prev, { role: "assistant", text: msg, time: new Date() }]);
      speak(msg);
    };

    // saat
    const isTimeQ = (lang === "tr-TR" && (lower.includes("saat kaç") || lower.includes("saat ne"))) ||
      (lang === "en-US" && (lower.includes("what time") || lower.includes("current time")));
    if (isTimeQ) { reply(lang === "tr-TR" ? `Şu an saat ${formatTime(new Date(), lang)}.` : `It's ${formatTime(new Date(), lang)} right now.`); return; }

    // tarih
    const isDateQ = (lang === "tr-TR" && (lower.includes("ayın kaçı") || lower.includes("hangi gün") || lower.includes("tarih ne"))) ||
      (lang === "en-US" && (lower.includes("what day") || lower.includes("what date") || lower.includes("today's date")));
    if (isDateQ) { reply(lang === "tr-TR" ? `Bugün ${formatDate(new Date(), lang)}.` : `Today is ${formatDate(new Date(), lang)}.`); return; }

    // hava durumu
    const isWeatherQ = (lang === "tr-TR" && lower.includes("hava")) || (lang === "en-US" && lower.includes("weather"));
    if (isWeatherQ) {
      setAssistState("thinking");
      const msg = await getWeatherReply();
      reply(msg);
      return;
    }

    // hesap makinesi
    const calcTriggerTR = lower.includes("kaç eder") || lower.includes("nedir") || /\d+\s*(çarpı|bölü|artı|eksi|\+|\-|\*|\/)/.test(lower);
    const calcTriggerEN = lower.includes("equals") || lower.includes("what is") && /\d/.test(lower);
    if ((lang === "tr-TR" && calcTriggerTR) || (lang === "en-US" && calcTriggerEN)) {
      const expr = extractMathExpression(trimmed);
      if (expr) {
        const result = safeCalculate(expr);
        if (result !== null) {
          reply(lang === "tr-TR" ? `Sonuç ${result}.` : `That equals ${result}.`);
          return;
        }
      }
    }

    // not al
    const noteTriggerTR = lower.match(/^not (al|ekle|tut)[:,]?\s*(.+)/i) || lower.match(/^not\s*[:\-]\s*(.+)/i);
    const noteTriggerEN = lower.match(/^(take a note|add a note|note that)[:,]?\s*(.+)/i);
    if (lang === "tr-TR" && noteTriggerTR) {
      const content = (noteTriggerTR[2] || noteTriggerTR[1] || "").trim();
      if (content && content.length > 1) { addNote(content); reply("Not eklendi."); return; }
    }
    if (lang === "en-US" && noteTriggerEN) {
      const content = (noteTriggerEN[2] || "").trim();
      if (content) { addNote(content); reply("Note added."); return; }
    }

    // notları oku
    const wantsNotesTR = lower.includes("notlarımı oku") || lower.includes("notlarımı listele") || lower.includes("notlarım ne");
    const wantsNotesEN = lower.includes("read my notes") || lower.includes("list my notes") || lower.includes("what are my notes");
    if (wantsNotesTR || wantsNotesEN) {
      if (notes.length === 0) reply(lang === "tr-TR" ? "Henüz hiç notun yok." : "You have no notes yet.");
      else {
        const top = notes.slice(0, 5).map((n) => n.text).join(lang === "tr-TR" ? "; sonra " : "; then ");
        reply(lang === "tr-TR" ? `Son notların: ${top}.` : `Your recent notes: ${top}.`);
      }
      return;
    }

    // zamanlayıcı
    const timerTriggerTR = lower.includes("zamanlayıcı") || lower.includes("dakika sonra") || lower.includes("saniye sonra") || lower.includes("saat sonra") || lower.includes("hatırlat");
    const timerTriggerEN = lower.includes("timer") || lower.includes("remind me") || lower.includes("minutes from now") || lower.includes("seconds from now");
    if (timerTriggerTR || timerTriggerEN) {
      const seconds = lang === "tr-TR" ? parseTurkishDuration(lower) : parseEnglishDuration(lower);
      if (seconds && seconds > 0) {
        setReminderTimer(seconds, trimmed);
        reply(
          lang === "tr-TR"
            ? `Tamam, ${seconds < 60 ? seconds + " saniye" : Math.round(seconds / 60) + " dakika"} sonra hatırlatacağım.`
            : `Okay, I'll remind you in ${seconds < 60 ? seconds + " seconds" : Math.round(seconds / 60) + " minutes"}.`
        );
        return;
      }
    }

    // genel sohbet -> AI
    const historySnapshot = [...transcript, { role: "user", text: trimmed }];
    const aiReply = await askAI(trimmed, historySnapshot);
    reply(aiReply);
  }, [lang, notes, addNote, setReminderTimer, speak, transcript, askAI, getWeatherReply]);

  // ---------- Speech recognition ----------
  const ensureRecognition = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSupportError(lang === "tr-TR" ? "Bu tarayıcı konuşma tanımayı desteklemiyor. Lütfen Chrome kullan." : "This browser doesn't support speech recognition. Please use Chrome.");
      return null;
    }
    const recog = new SR();
    recog.lang = lang;
    recog.continuous = true;
    recog.interimResults = true;
    recog.onresult = (event) => {
      let finalText = "", interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalText += res[0].transcript; else interimText += res[0].transcript;
      }
      if (interimText) setInterim(interimText);
      if (finalText) { setInterim(""); handleUserUtterance(finalText); }
    };
    recog.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setPermissionError(lang === "tr-TR" ? "Mikrofon izni reddedildi. Tarayıcı ayarlarından izin verip tekrar dene." : "Microphone permission denied. Allow it in browser settings and try again.");
      }
    };
    recog.onend = () => {
      if (!stoppedManually.current) { try { recog.start(); } catch {} }
    };
    return recog;
  }, [lang, handleUserUtterance]);

  const startListening = useCallback(async () => {
    setPermissionError(""); setSupportError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      startMetering(stream);
    } catch {
      setPermissionError(
        lang === "tr-TR"
          ? "Mikrofona erişilemedi. Bu, tarayıcı/uygulama izinleriyle ilgili olabilir — alttaki metin kutusunu kullanabilirsin."
          : "Couldn't access the microphone. This may be a browser/app permission issue — you can use the text box below instead."
      );
      return;
    }
    const recog = ensureRecognition();
    if (!recog) return;
    recognitionRef.current = recog;
    stoppedManually.current = false;
    try { recog.start(); setAssistState("listening"); } catch {}
  }, [ensureRecognition, lang, startMetering]);

  const stopListening = useCallback(() => {
    stoppedManually.current = true;
    if (recognitionRef.current) { try { recognitionRef.current.stop(); } catch {} recognitionRef.current = null; }
    stopMetering();
    setAssistState("idle");
    setInterim("");
  }, [stopMetering]);

  useEffect(() => {
    return () => {
      stopListening();
      timersRef.current.forEach((id) => clearTimeout(id));
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, [stopListening]);

  const toggleListening = () => { if (assistState === "listening") stopListening(); else startListening(); };

  const handleTextSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const value = textInput.trim();
    if (!value) return;
    setTextInput("");
    handleUserUtterance(value);
  };

  const clearHistory = () => {
    setTranscript([]);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setAssistState("idle");
  };

  const quickAction = (type) => {
    if (type === "time") handleUserUtterance(lang === "tr-TR" ? "saat kaç" : "what time is it");
    if (type === "date") handleUserUtterance(lang === "tr-TR" ? "bugün ayın kaçı" : "what is today's date");
    if (type === "weather") handleUserUtterance(lang === "tr-TR" ? "hava nasıl" : "what's the weather");
    if (type === "notes") setShowNotes(true);
  };

  const stateLabel = {
    idle: lang === "tr-TR" ? "Dinlemiyorum" : "Not listening",
    listening: lang === "tr-TR" ? "Dinliyorum…" : "Listening…",
    thinking: lang === "tr-TR" ? "Düşünüyorum…" : "Thinking…",
    speaking: lang === "tr-TR" ? "Konuşuyorum…" : "Speaking…",
  }[assistState];

  return (
    <div className="w-full h-full min-h-screen flex flex-col" style={{ background: theme.bg, color: theme.text, fontFamily: "Inter, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .display-font { font-family: 'Space Grotesk', sans-serif; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .msg-in { animation: fadeIn 220ms ease-out; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-thumb { background: ${theme.borderSoft}; border-radius: 4px; }
      `}</style>

      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: theme.accent, boxShadow: `0 0 8px ${theme.accent}` }} />
          <h1 className="display-font text-lg font-semibold tracking-tight">Dostun</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={clearHistory} className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full border" style={{ borderColor: theme.border, color: theme.textDim }} aria-label={lang === "tr-TR" ? "Geçmişi temizle" : "Clear history"}>
            <RotateCcw size={13} />
          </button>
          <button onClick={() => setShowSettings(true)} className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full border" style={{ borderColor: theme.border, color: theme.textDim }} aria-label={lang === "tr-TR" ? "Ayarlar" : "Settings"}>
            <Settings size={14} />
          </button>
        </div>
      </div>

      {/* Transcript */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-2 space-y-3" style={{ minHeight: 0 }}>
        {transcript.length === 0 && !interim && (
          <div className="h-full flex flex-col items-center justify-center text-center px-6" style={{ color: theme.textFaint }}>
            <p className="text-sm leading-relaxed">
              {lang === "tr-TR"
                ? "Mikrofona dokun, yaz, veya bir komut dene: saat, tarih, hava durumu, not, zamanlayıcı, hesap makinesi."
                : "Tap the mic, type, or try a command: time, date, weather, notes, timer, calculator."}
            </p>
          </div>
        )}
        {transcript.map((m, i) => (
          <div key={i} className={`msg-in max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${m.role === "user" ? "ml-auto" : ""}`}
            style={{ background: m.role === "user" ? theme.panelAlt : theme.panel, border: m.role === "assistant" ? `1px solid ${theme.border}` : "none" }}>
            {m.text}
          </div>
        ))}
        {interim && (
          <div className="msg-in max-w-[85%] ml-auto px-4 py-2.5 rounded-2xl text-sm" style={{ background: theme.panelAlt, opacity: 0.6 }}>{interim}</div>
        )}
      </div>

      {(permissionError || supportError) && (
        <div className="px-5 pb-1"><p className="text-xs" style={{ color: theme.error }}>{permissionError || supportError}</p></div>
      )}

      {/* Orb + status */}
      <div className="flex flex-col items-center pt-2 pb-1">
        <Orb state={assistState} level={level} theme={theme} />
        <p className="text-xs mt-1" style={{ color: theme.textFaint }}>{stateLabel}</p>
      </div>

      {/* Quick actions */}
      <div className="flex items-center justify-center gap-2 px-5 py-3 flex-wrap">
        <button onClick={() => quickAction("time")} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full border" style={{ borderColor: theme.border, color: theme.textDim }}>
          <Clock size={13} /> {lang === "tr-TR" ? "Saat" : "Time"}
        </button>
        <button onClick={() => quickAction("date")} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full border" style={{ borderColor: theme.border, color: theme.textDim }}>
          <Calendar size={13} /> {lang === "tr-TR" ? "Tarih" : "Date"}
        </button>
        <button onClick={() => quickAction("weather")} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full border" style={{ borderColor: theme.border, color: theme.textDim }}>
          <Cloud size={13} /> {lang === "tr-TR" ? "Hava" : "Weather"}
        </button>
        <button onClick={() => quickAction("notes")} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full border" style={{ borderColor: theme.border, color: theme.textDim }}>
          <StickyNote size={13} /> {lang === "tr-TR" ? "Notlar" : "Notes"} {notes.length > 0 && `(${notes.length})`}
        </button>
      </div>

      {/* Text input + Mic */}
      <div className="px-5 pb-4">
        <div className="flex items-center gap-2 mb-4">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleTextSubmit(e);
              }
            }}
            placeholder={lang === "tr-TR" ? "Yazarak konuş…" : "Type a message…"}
            className="flex-1 px-4 py-3 rounded-full text-sm outline-none"
            style={{ background: theme.panel, border: `1px solid ${theme.border}`, color: theme.text }}
          />
          <button
            type="button"
            onClick={handleTextSubmit}
            onTouchEnd={(e) => { e.preventDefault(); handleTextSubmit(e); }}
            className="rounded-full flex items-center justify-center active:scale-95"
            style={{ width: 48, height: 48, background: theme.accent, flexShrink: 0, touchAction: "manipulation" }}
            aria-label={lang === "tr-TR" ? "Gönder" : "Send"}
          >
            <Send size={18} color={themeName === "dark" ? "#0B0E14" : "#FFFFFF"} />
          </button>
        </div>

        <div className="flex justify-center">
          <button onClick={toggleListening} className="rounded-full flex items-center justify-center transition-transform active:scale-95"
            style={{ width: 68, height: 68, background: assistState === "listening" ? theme.accent : theme.panel, border: `1.5px solid ${assistState === "listening" ? theme.accent : theme.borderSoft}` }}
            aria-label={assistState === "listening" ? (lang === "tr-TR" ? "Dinlemeyi durdur" : "Stop listening") : (lang === "tr-TR" ? "Dinlemeye başla" : "Start listening")}>
            {assistState === "listening" ? <Square size={24} color={theme.bg} fill={theme.bg} /> : <Mic size={24} color={theme.text} />}
          </button>
        </div>
      </div>

      {/* Notes drawer */}
      {showNotes && (
        <div className="fixed inset-0 flex items-end justify-center z-50" style={{ background: "rgba(0,0,0,0.55)" }} onClick={() => setShowNotes(false)}>
          <div className="w-full max-w-md rounded-t-3xl p-5 max-h-[70vh] overflow-y-auto" style={{ background: theme.panel, border: `1px solid ${theme.border}` }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="display-font text-base font-semibold">{lang === "tr-TR" ? "Notların" : "Your notes"}</h2>
              <button onClick={() => setShowNotes(false)} style={{ color: theme.textFaint }}><X size={18} /></button>
            </div>
            {notes.length === 0 ? (
              <p className="text-sm" style={{ color: theme.textFaint }}>
                {lang === "tr-TR" ? 'Henüz not yok. "Not al: ..." diyerek veya yazarak not bırakabilirsin.' : 'No notes yet. Say or type "Take a note: ..." to add one.'}
              </p>
            ) : (
              <div className="space-y-2">
                {notes.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl" style={{ background: theme.panelAlt }}>
                    <div>
                      <p className="text-sm leading-relaxed">{n.text}</p>
                      <p className="text-[11px] mt-1" style={{ color: theme.textFaint }}>{new Date(n.time).toLocaleString(lang === "tr-TR" ? "tr-TR" : "en-US")}</p>
                    </div>
                    <button onClick={() => deleteNote(n.id)} style={{ color: theme.textFaint }}><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Settings drawer */}
      {showSettings && (
        <div className="fixed inset-0 flex items-end justify-center z-50" style={{ background: "rgba(0,0,0,0.55)" }} onClick={() => setShowSettings(false)}>
          <div className="w-full max-w-md rounded-t-3xl p-5 max-h-[80vh] overflow-y-auto" style={{ background: theme.panel, border: `1px solid ${theme.border}` }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="display-font text-base font-semibold">{lang === "tr-TR" ? "Ayarlar" : "Settings"}</h2>
              <button onClick={() => setShowSettings(false)} style={{ color: theme.textFaint }}><X size={18} /></button>
            </div>

            {/* Language */}
            <div className="mb-5">
              <p className="text-xs mb-2 font-medium" style={{ color: theme.textDim }}>{lang === "tr-TR" ? "Dil" : "Language"}</p>
              <div className="flex gap-2">
                <button onClick={() => setLang("tr-TR")} className="flex-1 flex items-center justify-center gap-1.5 text-sm px-3 py-2.5 rounded-xl border"
                  style={{ borderColor: lang === "tr-TR" ? theme.accent : theme.border, background: lang === "tr-TR" ? theme.accentSoft : "transparent", color: theme.text }}>
                  <Globe size={14} /> Türkçe
                </button>
                <button onClick={() => setLang("en-US")} className="flex-1 flex items-center justify-center gap-1.5 text-sm px-3 py-2.5 rounded-xl border"
                  style={{ borderColor: lang === "en-US" ? theme.accent : theme.border, background: lang === "en-US" ? theme.accentSoft : "transparent", color: theme.text }}>
                  <Globe size={14} /> English
                </button>
              </div>
            </div>

            {/* Theme */}
            <div className="mb-5">
              <p className="text-xs mb-2 font-medium" style={{ color: theme.textDim }}>{lang === "tr-TR" ? "Görünüm" : "Appearance"}</p>
              <div className="flex gap-2">
                <button onClick={() => setThemeName("dark")} className="flex-1 flex items-center justify-center gap-1.5 text-sm px-3 py-2.5 rounded-xl border"
                  style={{ borderColor: themeName === "dark" ? theme.accent : theme.border, background: themeName === "dark" ? theme.accentSoft : "transparent", color: theme.text }}>
                  <Moon size={14} /> {lang === "tr-TR" ? "Karanlık" : "Dark"}
                </button>
                <button onClick={() => setThemeName("light")} className="flex-1 flex items-center justify-center gap-1.5 text-sm px-3 py-2.5 rounded-xl border"
                  style={{ borderColor: themeName === "light" ? theme.accent : theme.border, background: themeName === "light" ? theme.accentSoft : "transparent", color: theme.text }}>
                  <Sun size={14} /> {lang === "tr-TR" ? "Aydınlık" : "Light"}
                </button>
              </div>
            </div>

            {/* Voice */}
            <div className="mb-5">
              <p className="text-xs mb-2 font-medium" style={{ color: theme.textDim }}>{lang === "tr-TR" ? "Ses" : "Voice"}</p>
              {matchingVoices.length === 0 ? (
                <p className="text-xs" style={{ color: theme.textFaint }}>{lang === "tr-TR" ? "Bu dil için ses seçeneği bulunamadı." : "No voices found for this language."}</p>
              ) : (
                <>
                  <div className="flex gap-2 mb-3">
                    <button
                      onClick={() => { const v = matchingVoices.find((v) => guessGender(v) === "male"); if (v) setVoiceURI(v.voiceURI); }}
                      className="flex-1 text-xs px-3 py-2 rounded-lg border"
                      style={{ borderColor: theme.border, color: theme.textDim }}
                    >
                      {lang === "tr-TR" ? "Erkek ses" : "Male voice"}
                    </button>
                    <button
                      onClick={() => { const v = matchingVoices.find((v) => guessGender(v) === "female"); if (v) setVoiceURI(v.voiceURI); }}
                      className="flex-1 text-xs px-3 py-2 rounded-lg border"
                      style={{ borderColor: theme.border, color: theme.textDim }}
                    >
                      {lang === "tr-TR" ? "Kadın ses" : "Female voice"}
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {matchingVoices.map((v) => (
                      <button key={v.voiceURI} onClick={() => setVoiceURI(v.voiceURI)}
                        className="w-full flex items-center justify-between text-sm px-3 py-2.5 rounded-xl border text-left"
                        style={{ borderColor: voiceURI === v.voiceURI ? theme.accent : theme.border, background: voiceURI === v.voiceURI ? theme.accentSoft : "transparent", color: theme.text }}>
                        <span className="flex items-center gap-2 truncate"><Volume2 size={13} style={{ flexShrink: 0 }} /> <span className="truncate">{v.name}</span></span>
                        <span className="text-[11px]" style={{ color: theme.textFaint, flexShrink: 0 }}>{v.lang}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Calculator hint */}
            <div className="mb-2 px-3 py-3 rounded-xl" style={{ background: theme.panelAlt }}>
              <p className="text-xs flex items-center gap-1.5 mb-1" style={{ color: theme.textDim }}><Calculator size={13} /> {lang === "tr-TR" ? "Hesap makinesi" : "Calculator"}</p>
              <p className="text-[11px]" style={{ color: theme.textFaint }}>
                {lang === "tr-TR" ? '"23 çarpı 17 kaç eder" gibi sorular yazabilir ya da söyleyebilirsin.' : 'Try asking "what is 23 times 17" by voice or text.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
