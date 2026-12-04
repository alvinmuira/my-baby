import { useEffect, useRef, useState } from "react";
import { LYRICS } from "../data/content";
import LilyBackground from "./LilyBackground";

const NO_DODGE_OFFSETS = [
  { x: 56, y: -14 },
  { x: -64, y: 12 },
  { x: 42, y: 18 },
];

export default function SongClimaxAct({ audioRef, audioCtxRef, musicGainRef }) {
  const [lyricText, setLyricText] = useState("");
  const [lyricVisible, setLyricVisible] = useState(false);
  const [climaxLocked, setClimaxLocked] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [muted, setMuted] = useState(false);

  // Makes "No" dodge hasty hovers/taps a few times before settling
  const [noDodges, setNoDodges] = useState(0);
  const [noOffset, setNoOffset] = useState({ x: 0, y: 0 });

  const climaxLockedRef = useRef(false);
  const lastLyricIdxRef = useRef(-1);
  const lyricTimeoutRef = useRef(null);
  const fallbackStartRef = useRef(0);
  const fallbackIntervalRef = useRef(null);
  const flowerCanvasRef = useRef(null);
  const flowerAnimRef = useRef(null);

  const lockAtClimax = (text) => {
    if (climaxLockedRef.current) return;
    climaxLockedRef.current = true;
    setClimaxLocked(true);
    setLyricText(text || "Be My Baby?");
    setLyricVisible(true);
  };

  const updateLyricsForTime = (currentTime) => {
    if (climaxLockedRef.current) return;

    let activeIdx = 0;
    for (let i = 0; i < LYRICS.length; i++) {
      if (currentTime >= LYRICS[i].time) {
        activeIdx = i;
      }
    }

    if (activeIdx !== lastLyricIdxRef.current) {
      lastLyricIdxRef.current = activeIdx;
      const entry = LYRICS[activeIdx];

      if (lyricTimeoutRef.current) clearTimeout(lyricTimeoutRef.current);
      setLyricVisible(false);

      lyricTimeoutRef.current = setTimeout(() => {
        if (entry.climax) {
          lockAtClimax(entry.text);
          return;
        }
        if (climaxLockedRef.current) return;

        setLyricText(entry.text);
        setLyricVisible(Boolean(entry.text));
      }, 220);
    }
  };

  const playOpeningDrumbeat = () => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(muted ? 0 : 0.65, ctx.currentTime);
    gainNode.connect(ctx.destination);
    musicGainRef.current = gainNode;

    const now = ctx.currentTime;
    const kickTimes = [0.08, 0.48, 0.88];
    kickTimes.forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(115, now + offset);
      osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.18);
      gain.gain.setValueAtTime(0.8, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.28);
      osc.connect(gain);
      gain.connect(gainNode);
      osc.start(now + offset);
      osc.stop(now + offset + 0.3);
    });

    const bufferSize = ctx.sampleRate * 0.25;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] =
        (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.06));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const snareGain = ctx.createGain();
    snareGain.gain.setValueAtTime(0.45, now + 1.28);
    snareGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    noise.connect(snareGain);
    snareGain.connect(gainNode);
    noise.start(now + 1.28);
  };

  useEffect(() => {
    const audioEl = audioRef.current;
    const hasAudioSrc = Boolean(audioEl?.getAttribute("src"));

    if (hasAudioSrc && audioEl) {
      const onTimeUpdate = () => updateLyricsForTime(audioEl.currentTime);
      audioEl.addEventListener("timeupdate", onTimeUpdate);
      audioEl.play().catch(() => {});
      return () => {
        audioEl.removeEventListener("timeupdate", onTimeUpdate);
        if (lyricTimeoutRef.current) clearTimeout(lyricTimeoutRef.current);
        if (flowerAnimRef.current) cancelAnimationFrame(flowerAnimRef.current);
      };
    }

    playOpeningDrumbeat();
    fallbackStartRef.current = performance.now();

    fallbackIntervalRef.current = setInterval(() => {
      const elapsed = (performance.now() - fallbackStartRef.current) / 1000;
      updateLyricsForTime(elapsed);
    }, 100);

    return () => {
      if (fallbackIntervalRef.current) clearInterval(fallbackIntervalRef.current);
      if (lyricTimeoutRef.current) clearTimeout(lyricTimeoutRef.current);
      if (flowerAnimRef.current) cancelAnimationFrame(flowerAnimRef.current);
    };
  }, []);

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);

    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    }

    if (musicGainRef.current && audioCtxRef.current) {
      musicGainRef.current.gain.setValueAtTime(
        nextMuted ? 0 : 0.65,
        audioCtxRef.current.currentTime
      );
    }
  };

  const drawFlower = (ctx, flower) => {
    const { x, y, radius, petals, rot, alpha, petalColor, centerColor } = flower;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    for (let i = 0; i < petals; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / petals);
      ctx.beginPath();
      ctx.ellipse(
        0,
        -radius * 0.52,
        radius * 0.34,
        radius * 0.56,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = petalColor;
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = centerColor;
    ctx.fill();

    ctx.restore();
  };

  const launchFlowerPop = () => {
    const canvas = flowerCanvasRef.current;
    if (!canvas) return;
    if (flowerAnimRef.current) cancelAnimationFrame(flowerAnimRef.current);

    const ctx = canvas.getContext("2d");
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);

    const petalPalette = ["#F5DC9B", "#F2547D", "#FFF6F8", "#F7B2C4"];
    const centerPalette = ["#E6D138", "#F5DC9B", "#FFF0F5"];

    const flowers = Array.from({ length: 44 }, (_, idx) => {
      const burstFromCenter = idx < 20;
      return {
        x: burstFromCenter
          ? w * 0.5 + (Math.random() - 0.5) * 220
          : Math.random() * w,
        y: burstFromCenter
          ? h * 0.45 + (Math.random() - 0.5) * 140
          : h * 0.25 + Math.random() * h * 0.65,
        vx: (Math.random() - 0.5) * 4.2,
        vy: burstFromCenter
          ? -Math.random() * 5.2 - 1.5
          : -Math.random() * 2.5 - 0.6,
        targetRadius: Math.random() * 14 + 12,
        radius: 2,
        petals: Math.random() > 0.45 ? 6 : 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.035,
        alpha: 0.95,
        popDelay: Math.random() * 18,
        life: 0,
        maxLife: 115 + Math.random() * 45,
        petalColor:
          petalPalette[Math.floor(Math.random() * petalPalette.length)],
        centerColor:
          centerPalette[Math.floor(Math.random() * centerPalette.length)],
      };
    });

    const step = () => {
      ctx.clearRect(0, 0, w, h);
      let anyActive = false;

      for (const f of flowers) {
        if (f.popDelay > 0) {
          f.popDelay -= 1;
          anyActive = true;
          continue;
        }

        f.life += 1;
        const popProgress = Math.min(1, f.life / 14);
        const popScale =
          popProgress < 1
            ? Math.sin((popProgress * Math.PI) / 2) * 1.15
            : 1 + 0.08 * Math.sin((f.life - 14) * 0.14);

        f.radius = f.targetRadius * popScale;
        f.x += f.vx;
        f.y += f.vy;
        f.vx *= 0.985;
        f.vy = f.vy * 0.985 - 0.015;
        f.rot += f.vrot;

        const fadeStart = f.maxLife * 0.65;
        if (f.life > fadeStart) {
          f.alpha = Math.max(0, 1 - (f.life - fadeStart) / (f.maxLife - fadeStart));
        }

        if (f.life < f.maxLife && f.alpha > 0.01) {
          anyActive = true;
          drawFlower(ctx, f);
        }
      }

      if (anyActive) {
        flowerAnimRef.current = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    flowerAnimRef.current = requestAnimationFrame(step);
  };

  const handleYes = () => {
    setAccepted(true);
    setLyricVisible(false);
    setTimeout(() => {
      setLyricText("I Love You so much Mine ❤️");
      setLyricVisible(true);
      launchFlowerPop();
    }, 320);
  };

  const triggerNoEvasion = (e) => {
    if (noDodges >= NO_DODGE_OFFSETS.length) return;
    if (e) e.preventDefault();
    const nextDodge = noDodges + 1;
    setNoDodges(nextDodge);
    setNoOffset(NO_DODGE_OFFSETS[nextDodge - 1]);
  };

  const handleNo = () => {
    if (noDodges < NO_DODGE_OFFSETS.length) {
      triggerNoEvasion();
      return;
    }

    if (fallbackIntervalRef.current) clearInterval(fallbackIntervalRef.current);
    if (lyricTimeoutRef.current) clearTimeout(lyricTimeoutRef.current);
    if (flowerAnimRef.current) cancelAnimationFrame(flowerAnimRef.current);
    try {
      audioRef.current?.pause();
    } catch (e) {}
    if (musicGainRef.current && audioCtxRef.current) {
      musicGainRef.current.gain.setValueAtTime(0, audioCtxRef.current.currentTime);
    }

    setRejected(true);
    let remaining = 5;
    setCountdown(remaining);

    const interval = setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setCountdown(remaining);
      } else {
        clearInterval(interval);
        setCountdown(0);
        try {
          window.location.replace("about:blank");
        } catch (e) {}
      }
    }, 1000);
  };

  const showChoices = climaxLocked && !accepted;

  return (
    <>
      {!rejected && <LilyBackground />}

      <canvas
        ref={flowerCanvasRef}
        className={`pointer-events-none fixed inset-0 w-full h-full z-40 ${
          accepted ? "" : "hidden"
        }`}
        aria-hidden="true"
      />

      {!rejected && (
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "Unmute music" : "Mute music"}
          className="fixed top-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#16080E]/65 backdrop-blur-md border border-[#F7B2C4]/35 text-[#FFF6F8]/90 hover:border-[#F5DC9B]/80 hover:text-[#F5DC9B] font-['Plus_Jakarta_Sans',sans-serif] text-[11px] uppercase tracking-[0.2em] font-medium transition-all duration-250 cursor-pointer"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              muted ? "bg-[#F2547D]/60" : "bg-[#F5DC9B]"
            }`}
          />
          <span>{muted ? "Muted" : "Sound On"}</span>
        </button>
      )}

      <section
        id="act-3"
        className="relative z-10 min-h-screen w-full flex flex-col items-center justify-center px-6 py-14 text-center"
      >
        <div className="w-full max-w-2xl mx-auto flex flex-col items-center justify-center gap-10">
          <div
            className={`w-full flex flex-col items-center justify-center transition-all duration-500 ${
              showChoices
                ? "px-7 py-8 rounded-[2rem] bg-[#19070F]/72 backdrop-blur-md border border-[#F5DC9B]/45"
                : "min-h-[150px] px-6 py-5 rounded-3xl"
            }`}
            style={{
              background: showChoices
                ? "radial-gradient(circle at center, rgba(58, 12, 29, 0.72) 0%, rgba(18, 5, 11, 0.84) 100%)"
                : lyricText
                ? "radial-gradient(circle at center, rgba(16, 4, 10, 0.62) 0%, rgba(16, 4, 10, 0.25) 58%, transparent 80%)"
                : undefined,
              boxShadow: showChoices
                ? "0 18px 48px rgba(0, 0, 0, 0.72), 0 0 36px rgba(245, 220, 155, 0.16)"
                : undefined,
            }}
          >
            {showChoices && (
              <span className="mb-3 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] uppercase tracking-[0.28em] text-[#F7B2C4]/85">
                The Question
              </span>
            )}

            <h1
              className={`lyric-transition font-['Cormorant_Garamond',serif] text-balance transition-all duration-500 ${
                accepted
                  ? "italic text-[36px] sm:text-[46px] leading-[46px] sm:leading-[56px] font-medium text-[#FFF6F8]"
                  : showChoices
                  ? "not-italic text-[42px] sm:text-[56px] leading-[48px] sm:leading-[64px] tracking-[-0.01em] font-semibold text-[#F5DC9B]"
                  : "text-[34px] sm:text-[42px] leading-[44px] sm:leading-[52px] tracking-[0.01em] font-medium text-[#FFF6F8]"
              } ${
                lyricVisible
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-1"
              }`}
              style={{
                textShadow: accepted
                  ? "0 3px 26px rgba(0, 0, 0, 0.92), 0 0 32px rgba(242, 84, 125, 0.45)"
                  : showChoices
                  ? "0 4px 28px rgba(0, 0, 0, 0.95), 0 0 38px rgba(245, 220, 155, 0.48)"
                  : "0 2px 22px rgba(0, 0, 0, 0.88), 0 0 18px rgba(247, 178, 196, 0.2)",
              }}
            >
              {lyricText}
            </h1>
          </div>

          {showChoices && (
            <div className="w-full max-w-md flex flex-col items-center gap-4 transition-opacity duration-600 ease-[cubic-bezier(0.2,0,0,1)]">
              <button
                type="button"
                onClick={handleYes}
                className="w-full max-w-xs inline-flex items-center justify-center gap-2 px-7 py-4 rounded-full bg-[#3A0C1D]/85 backdrop-blur-md border border-[#F5DC9B]/85 text-[#FFF6F8] hover:bg-[#541229]/90 hover:border-[#F5DC9B] hover:text-[#F5DC9B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5DC9B] transition-all duration-250 ease-out cursor-pointer"
                style={{
                  boxShadow:
                    "0 8px 28px rgba(0, 0, 0, 0.65), 0 0 24px rgba(242, 84, 125, 0.28)",
                }}
              >
                <span className="font-['Cormorant_Garamond',serif] italic text-[20px] leading-[24px] tracking-[0.02em] font-semibold">
                  Yes, I&apos;ll be your baby (Girlfriend)
                </span>
              </button>

              <button
                type="button"
                onPointerEnter={triggerNoEvasion}
                onPointerDown={triggerNoEvasion}
                onClick={handleNo}
                style={{
                  transform: `translate3d(${noOffset.x}px, ${noOffset.y}px, 0)`,
                }}
                className="inline-flex items-center justify-center gap-2 px-7 py-2 rounded-full bg-[#14070D]/65 backdrop-blur-md border border-[#F7B2C4]/25 text-[#F7B2C4]/75 hover:text-[#FFF6F8] hover:border-[#F7B2C4]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7B2C4]/50 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] uppercase tracking-[0.22em] font-medium transition-transform duration-300 ease-out cursor-pointer"
              >
                <span>
                  {noDodges > 0 && noDodges < NO_DODGE_OFFSETS.length
                    ? "Are you sure?"
                    : "No"}
                </span>
              </button>
            </div>
          )}
        </div>
      </section>

      {rejected && (
        <section className="fixed inset-0 z-50 bg-[#000000] flex flex-col items-center justify-center gap-4 px-6 text-center">
          {countdown > 0 && (
            <>
              <p className="font-['Plus_Jakarta_Sans',sans-serif] text-2xl leading-8 font-medium text-[#F8F5F0]">
                Ooh
              </p>
              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium tracking-[0.5px] text-[#747682] tabular-nums">
                {countdown}
              </span>
            </>
          )}
        </section>
      )}
    </>
  );
}