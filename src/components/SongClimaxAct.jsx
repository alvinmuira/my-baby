import { useEffect, useRef, useState } from "react";
import { LYRICS } from "../data/content";

export default function SongClimaxAct({ audioRef, audioCtxRef, musicGainRef }) {
  const [lyricText, setLyricText] = useState("");
  const [lyricVisible, setLyricVisible] = useState(false);
  const [climaxLocked, setClimaxLocked] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [countdown, setCountdown] = useState(5);

  const lastLyricIdxRef = useRef(-1);
  const fallbackStartRef = useRef(0);
  const fallbackIntervalRef = useRef(null);
  const confettiCanvasRef = useRef(null);

  const updateLyricsForTime = (currentTime) => {
    if (climaxLocked) return;

    let activeIdx = 0;
    for (let i = 0; i < LYRICS.length; i++) {
      if (currentTime >= LYRICS[i].time) {
        activeIdx = i;
      }
    }

    if (activeIdx !== lastLyricIdxRef.current) {
      lastLyricIdxRef.current = activeIdx;
      const entry = LYRICS[activeIdx];

      setLyricVisible(false);
      setTimeout(() => {
        setLyricText(entry.text);
        if (entry.climax) {
          setClimaxLocked(true);
        }
        if (entry.text) {
          setLyricVisible(true);
        }
      }, 260);
    }
  };

  const playOpeningDrumbeat = () => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.65, ctx.currentTime);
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
      return () => audioEl.removeEventListener("timeupdate", onTimeUpdate);
    }

    playOpeningDrumbeat();
    fallbackStartRef.current = performance.now();
    fallbackIntervalRef.current = setInterval(() => {
      const elapsed = (performance.now() - fallbackStartRef.current) / 1000;
      updateLyricsForTime(elapsed);
    }, 120);

    return () => {
      if (fallbackIntervalRef.current) clearInterval(fallbackIntervalRef.current);
    };
  }, []);

  const launchConfetti = () => {
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const colors = ["#F3D59B", "#E29595", "#F8F5F0", "#E0C38A"];

    const pieces = Array.from({ length: 90 }, () => ({
      x: w * 0.5 + (Math.random() - 0.5) * 140,
      y: h * 0.45,
      vx: (Math.random() - 0.5) * 8,
      vy: Math.random() * -10 - 3,
      size: Math.random() * 6 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 10,
    }));

    let animId;
    const frame = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.24;
        p.rot += p.vrot;
        if (p.y < h + 20) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      if (alive) {
        animId = requestAnimationFrame(frame);
      }
    };
    animId = requestAnimationFrame(frame);
  };

  const handleYes = () => {
    setAccepted(true);
    setLyricVisible(false);
    setTimeout(() => {
      setLyricText("You just made me the happiest guy alive ❤️");
      setLyricVisible(true);
      launchConfetti();
    }, 320);
  };

  const handleNo = () => {
    if (fallbackIntervalRef.current) clearInterval(fallbackIntervalRef.current);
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

  return (
    <>
      <canvas
        ref={confettiCanvasRef}
        className={`pointer-events-none fixed inset-0 w-full h-full z-40 ${
          accepted ? "" : "hidden"
        }`}
        aria-hidden="true"
      />

      <section
        id="act-3"
        className="relative z-10 min-h-screen w-full flex flex-col items-center justify-center px-6 py-12 text-center"
      >
        <div className="w-full max-w-md mx-auto flex flex-col items-center justify-center gap-8">
          <div className="min-h-[140px] flex items-center justify-center px-2">
            <h1
              className={`lyric-transition font-['Cormorant_Garamond',serif] text-[32px] leading-[40px] tracking-[-0.25px] font-semibold text-balance ${
                accepted
                  ? "text-[#E29595]"
                  : climaxLocked
                  ? "text-[#F3D59B]"
                  : "text-[#F8F5F0]"
              } ${lyricVisible ? "opacity-100" : "opacity-0"}`}
              style={{
                textShadow:
                  climaxLocked && !accepted
                    ? "0 0 32px rgba(243,213,155,0.45)"
                    : undefined,
              }}
            >
              {lyricText}
            </h1>
          </div>

          {climaxLocked && !accepted && (
            <div className="w-full flex flex-col items-center gap-4 transition-opacity duration-600 ease-[cubic-bezier(0.2,0,0,1)]">
              <button
                type="button"
                onClick={handleYes}
                className="w-full max-w-xs inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-[#F3D59B]/15 backdrop-blur-md border border-[#F3D59B]/75 text-[#F3D59B] hover:bg-[#F3D59B]/25 hover:border-[#F3D59B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D59B] transition-colors duration-250 ease-out cursor-pointer"
                style={{ boxShadow: "0 0 24px rgba(243,213,155,0.22)" }}
              >
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[15px] leading-[22px] tracking-[0.25px] font-medium">
                  Yes, I&apos;ll be your baby (Girlfriend)
                </span>
              </button>

              <button
                type="button"
                onClick={handleNo}
                className="inline-flex items-center justify-center gap-2 px-8 py-2 rounded-full bg-[#181B25]/60 backdrop-blur-md border border-[#747682]/40 text-[#C4C6D3] hover:text-[#F8F5F0] hover:border-[#747682] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#747682] transition-colors duration-250 ease-out cursor-pointer"
              >
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[15px] leading-[22px] tracking-[0.25px] font-medium">
                  No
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