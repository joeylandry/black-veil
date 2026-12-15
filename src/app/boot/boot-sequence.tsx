"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { bootScript, PROMPT, respond, type BootContext, type BootStep, type BootTone } from "@/content/boot-script";

type Seg = { text: string; tone?: BootTone };
type Line = { id: number; segs: Seg[] };
type Phase = "running" | "prompt" | "closing" | "off";

const CANCEL = Symbol("cancel");
const SOUND_KEY = "bv_boot_sound";
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/* ───────────────────────── Sound: a quiet CRT hum, POST beeps and key ticks ───────────────────────── */

function createSound() {
  let ctx: AudioContext | null = null;
  let hum: { osc: OscillatorNode; gain: GainNode } | null = null;
  let enabled = true;

  const ready = () => {
    if (!enabled) return null;
    try {
      ctx ??= new AudioContext();
    } catch {
      return null;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx.state === "running" ? ctx : null;
  };

  const tone = (freq: number, ms: number, volume: number, type: OscillatorType = "square") => {
    const c = ready();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = c.currentTime;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + ms / 1000 + 0.02);
  };

  return {
    beep: (freq = 880, ms = 140) => tone(freq, ms, 0.05),
    tick: () => tone(1600 + Math.random() * 900, 14, 0.012),
    startHum() {
      const c = ready();
      if (!c || hum) return;
      const osc = c.createOscillator();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = 58;
      filter.type = "lowpass";
      filter.frequency.value = 160;
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(0.022, c.currentTime + 1.2);
      osc.connect(filter).connect(gain).connect(c.destination);
      osc.start();
      hum = { osc, gain };
    },
    stopHum() {
      if (!hum || !ctx) return;
      const { osc, gain } = hum;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
      osc.stop(ctx.currentTime + 0.35);
      hum = null;
    },
    setEnabled(on: boolean) {
      enabled = on;
      if (!on) this.stopHum();
    },
    close() {
      this.stopHum();
      ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}

/* ───────────────────────────────────────────── Component ───────────────────────────────────────────── */

export function BootSequence({ context, next }: { context: Omit<BootContext, "today">; next: string }) {
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<Phase>("running");
  const [glitch, setGlitch] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  // Mutable machinery shared by the script runner and event handlers.
  const m = useRef({
    run: { alive: false },
    hurry: false,
    wake: null as null | (() => void),
    nextId: 0,
    declines: 0,
    reduced: false,
    sound: null as null | ReturnType<typeof createSound>,
    leaving: false,
  });

  /* Script runner. Runs once per mount; cleanup cancels it (StrictMode remounts restart it cleanly). */
  useEffect(() => {
    const s = m.current;
    const run = { alive: true };
    s.run = run;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.sound = createSound();
    const soundPref = window.localStorage.getItem(SOUND_KEY) !== "off";
    s.sound.setEnabled(soundPref);
    router.prefetch(next);

    const ops = terminalOps(s, run, setLines);
    const now = new Date();
    const today = `${String(now.getDate()).padStart(2, "0")}-${MONTHS[now.getMonth()]}-${now.getFullYear()}`;
    const script = bootScript({ ...context, today });

    const play = async () => {
      setSoundOn(soundPref);
      ops.reset();
      s.sound?.startHum();
      for (const step of script) await ops.step(step, setGlitch);
      ops.push(PROMPT, "bright");
      if (run.alive) setPhase("prompt");
    };
    play().catch((error) => {
      if (error !== CANCEL) throw error;
    });

    return () => {
      run.alive = false;
      s.wake?.();
      setGlitch(false);
      s.sound?.close();
      s.sound = null;
    };
    // The script is built from the first render's props; re-running mid-intro would restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Keep the newest line in view and the prompt focused. */
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, value]);
  useEffect(() => {
    if (phase === "prompt") inputRef.current?.focus();
  }, [phase]);

  const leave = (instant: boolean) => {
    const s = m.current;
    if (s.leaving) return;
    s.leaving = true;
    s.run.alive = false;
    s.wake?.();
    s.sound?.stopHum();
    setPhase("off");
    window.setTimeout(() => router.replace(next), instant || s.reduced ? 120 : 900);
  };

  /* Esc skips; Space/Enter (outside the prompt) fast-forwards the current line or pause. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        leave(true);
        return;
      }
      if (phase === "running" && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        hurry();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function hurry() {
    const s = m.current;
    s.sound?.startHum(); // the first gesture also unlocks audio where autoplay was blocked
    s.hurry = true;
    s.wake?.();
  }

  function onScreenClick() {
    if (phase === "running") hurry();
    else if (phase === "prompt") inputRef.current?.focus();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (phase !== "prompt") return;
    const s = m.current;
    const run = { alive: true };
    s.run = run;
    const ops = terminalOps(s, run, setLines);
    const typed = value.toUpperCase();
    setValue("");
    ops.push(`> ${typed}`);
    s.sound?.beep(660, 60);
    const reply = respond(typed, s.declines);
    if (["N", "NO", "DECLINE"].includes(typed.trim().toUpperCase())) s.declines += 1;
    if (reply.accept) {
      setPhase("closing");
      try {
        for (const text of reply.lines) {
          await ops.step({ t: "line", text, speed: 55, tone: reply.tone, after: 500 }, setGlitch);
        }
        await ops.step({ t: "progress", label: "DECRYPTING ARCHIVE  ", ms: 1300 }, setGlitch);
        await ops.step({ t: "glitch", ms: 380 }, setGlitch);
      } catch (error) {
        if (error !== CANCEL) throw error;
      }
      leave(false);
      return;
    }
    for (const text of reply.lines) ops.push(text, text === PROMPT ? "bright" : reply.tone);
  }

  function toggleSound() {
    const on = !soundOn;
    setSoundOn(on);
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off");
    const sound = m.current.sound;
    sound?.setEnabled(on);
    if (on && phase !== "off") sound?.startHum();
  }

  const last = lines.length - 1;
  return (
    <div className={`boot${glitch ? " is-glitch" : ""}${phase === "off" ? " is-off" : ""}`} onClick={onScreenClick}>
      <div className="boot-crt">
        <div className="boot-log" ref={logRef}>
          {lines.map((line, i) => (
            <div className="boot-line" key={line.id} aria-hidden="true">
              {line.segs.map((seg, j) => (
                <span key={j} className={seg.tone ? `t-${seg.tone}` : undefined}>
                  {seg.text}
                </span>
              ))}
              {i === last && (phase === "running" || phase === "closing") && <span className="boot-caret" />}
              {"​"}
            </div>
          ))}
          {phase === "prompt" && (
            <form className="boot-line boot-prompt" onSubmit={onSubmit}>
              <span aria-hidden="true">&gt; {value.toUpperCase()}</span>
              <span className="boot-caret" aria-hidden="true" />
              <input
                ref={inputRef}
                className="boot-input"
                value={value}
                onChange={(e) => setValue(e.target.value.slice(0, 60))}
                aria-label="Do you accept the assignment? Type Y or N, then press Enter."
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </form>
          )}
        </div>
        <div className="boot-fx boot-scanlines" aria-hidden="true" />
        <div className="boot-fx boot-roll" aria-hidden="true" />
        <div className="boot-fx boot-noise" aria-hidden="true" />
        <div className="boot-fx boot-vignette" aria-hidden="true" />
      </div>

      <div className="boot-controls" onClick={(e) => e.stopPropagation()}>
        {phase === "running" && <span className="boot-hint">SPACE · FAST-FORWARD</span>}
        <button type="button" onClick={toggleSound} aria-pressed={soundOn}>
          SOUND {soundOn ? "ON" : "OFF"}
        </button>
        <button type="button" onClick={() => leave(true)}>
          SKIP INTRO · ESC
        </button>
      </div>

      <div className="sr-only" aria-live="polite">
        {phase === "running" &&
          "A recovered terminal is booting. While building the new Fidelity headquarters at 200 Seaport Boulevard, work crews broke into a sealed chamber beneath Commonwealth Pier and found the records of the Black Veil, from the night of October 31, 1926. Your assignment is to restore them. Press Escape to skip the intro."}
        {phase === "prompt" && "Do you accept the assignment? Type Y and press Enter."}
      </div>
    </div>
  );
}

/* ───────────────────────────── Terminal operations used by the script runner ───────────────────────────── */

type Machine = {
  hurry: boolean;
  wake: null | (() => void);
  nextId: number;
  reduced: boolean;
  sound: null | ReturnType<typeof createSound>;
};

/** Helpers bound to one run of the script; once `run.alive` is false, the next await throws CANCEL. */
function terminalOps(s: Machine, run: { alive: boolean }, setLines: (update: (prev: Line[]) => Line[]) => void) {
  const check = () => {
    if (!run.alive) throw CANCEL;
  };

  /** Waits ms, or less if the viewer fast-forwards. */
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (ms <= 0 || s.hurry) return resolve();
      const done = () => {
        window.clearTimeout(id);
        if (s.wake === done) s.wake = null;
        resolve();
      };
      const id = window.setTimeout(done, s.reduced ? ms * 0.4 : ms);
      s.wake = done;
    }).then(check);

  const push = (text: string, tone?: BootTone) =>
    setLines((prev) => [...prev, { id: s.nextId++, segs: [{ text, tone }] }]);

  const addSeg = (text: string, tone?: BootTone) =>
    setLines((prev) => {
      if (!prev.length) return [{ id: s.nextId++, segs: [{ text, tone }] }];
      const lastLine = prev[prev.length - 1];
      return [...prev.slice(0, -1), { ...lastLine, segs: [...lastLine.segs, { text, tone }] }];
    });

  /** Replaces the text of the newest segment. */
  const setSeg = (text: string) =>
    setLines((prev) => {
      const lastLine = prev[prev.length - 1];
      if (!lastLine) return prev;
      const segs = lastLine.segs.slice();
      segs[segs.length - 1] = { ...segs[segs.length - 1], text };
      return [...prev.slice(0, -1), { ...lastLine, segs }];
    });

  const type = async (text: string, speed: number) => {
    if (speed <= 0 || s.reduced) {
      setSeg(text);
      return;
    }
    for (let i = 1; i <= text.length; i++) {
      if (s.hurry) {
        setSeg(text);
        return;
      }
      setSeg(text.slice(0, i));
      const ch = text[i - 1];
      if (ch !== " " && i % 2 === 0) s.sound?.tick();
      const beat = ".,:;?!".includes(ch) && text[i] === " " ? speed * 4 : speed;
      await sleep(beat + Math.random() * speed * 0.5);
    }
  };

  const step = async (st: BootStep, setGlitch: (on: boolean) => void) => {
    check();
    s.hurry = false; // a fast-forward ends only the line or pause it was pressed during
    switch (st.t) {
      case "line":
        push("", st.tone);
        await type(st.text, st.speed ?? 30);
        s.hurry = false;
        await sleep(st.after ?? 60);
        break;
      case "append":
        addSeg("", st.tone);
        await type(st.text, st.speed ?? 30);
        s.hurry = false;
        await sleep(st.after ?? 60);
        break;
      case "pause":
        await sleep(st.ms);
        break;
      case "clear":
        setLines(() => []);
        break;
      case "memory": {
        push("MEMORY TEST ");
        addSeg("");
        const steps = s.reduced ? 1 : 24;
        for (let i = 1; i <= steps; i++) {
          setSeg(`${String(Math.round((st.kb * i) / steps)).padStart(6, "0")}K`);
          if (i % 3 === 0) s.sound?.tick();
          await sleep(45);
        }
        addSeg(" OK", "ok");
        s.hurry = false;
        await sleep(250);
        break;
      }
      case "progress": {
        const width = 20;
        push(st.label);
        addSeg("");
        const stop = st.failAt ?? 100;
        const frames = s.reduced ? 1 : 30;
        for (let f = 1; f <= frames; f++) {
          const pct = Math.round((stop * f) / frames);
          const filled = Math.round((width * pct) / 100);
          setSeg(`[${"█".repeat(filled)}${"░".repeat(width - filled)}] ${String(pct).padStart(3, " ")}%`);
          await sleep(st.ms / frames);
        }
        if (st.failAt !== undefined) {
          s.sound?.beep(196, 220);
          addSeg(st.failText ?? "  FAILED", "alert");
        }
        s.hurry = false;
        await sleep(200);
        break;
      }
      case "glitch":
        if (s.reduced) break;
        s.sound?.beep(70 + Math.random() * 60, st.ms);
        setGlitch(true);
        try {
          await sleep(st.ms);
        } finally {
          setGlitch(false);
        }
        break;
      case "beep":
        s.sound?.beep(st.freq, st.ms);
        break;
    }
  };

  return { step, push, reset: () => setLines(() => []) };
}
