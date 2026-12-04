import { useEffect, useState } from "react";
import {
  CONSTELLATION_ORBS,
  CONSTELLATION_SEGMENTS,
} from "../data/content";

export default function ConstellationAct({ onUnlockAudio, onComplete }) {
  const [openedSet, setOpenedSet] = useState(() => new Set());
  const [activeIndex, setActiveIndex] = useState(null);
  const [isMorphing, setIsMorphing] = useState(false);
  const [showCta, setShowCta] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const count = openedSet.size;
  const allLit = count === CONSTELLATION_ORBS.length;

  useEffect(() => {
    if (!allLit) return;

    const morphTimer = setTimeout(() => {
      setIsMorphing(true);
    }, 500);

    const ctaTimer = setTimeout(() => {
      setShowCta(true);
    }, 820);

    return () => {
      clearTimeout(morphTimer);
      clearTimeout(ctaTimer);
    };
  }, [allLit]);

  const handleCloseModal = () => {
    if (activeIndex === null) return;
    const idx = activeIndex;
    setActiveIndex(null);

    setOpenedSet((prev) => {
      if (prev.has(idx)) return prev;
      const next = new Set(prev);
      next.add(idx);
      return next;
    });
  };

  const handleEnterLetter = () => {
    setIsExiting(true);
    setTimeout(() => {
      onComplete();
    }, 400);
  };

  return (
    <section
      id="act-1"
      className={`relative z-10 min-h-screen w-full flex flex-col justify-between px-6 py-12 transition-opacity duration-400 ${
        isExiting ? "opacity-0" : "opacity-100"
      }`}
    >
      <header className="text-center pt-4">
        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium tracking-wide text-[#C4C6D3]">
          Before you read anything, tap the lights...
        </p>
      </header>

      {/* Constellation Field */}
      <div className="relative flex-1 w-full max-w-md mx-auto my-6 min-h-[460px]">
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 340 460"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{
            transform: isMorphing ? "scale(0.35)" : "scale(1)",
            opacity: isMorphing ? 0 : 1,
            transition:
              "transform 850ms cubic-bezier(0.2, 0, 0, 1), opacity 850ms ease-out",
          }}
        >
          {CONSTELLATION_SEGMENTS.map((seg, idx) => {
            const isDrawn =
              (count >= 2 && idx <= count - 2) || (count === 5 && idx === 4);
            return (
              <line
                key={seg.id}
                className={`constellation-line ${isDrawn ? "drawn" : ""}`}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke="#F3D59B"
                strokeOpacity={seg.opacity}
                strokeWidth={seg.width}
              />
            );
          })}
        </svg>

        {/* 5 Scattered Glowing Orbs */}
        {CONSTELLATION_ORBS.map((orb, idx) => {
          const isOpened = openedSet.has(idx);
          return (
            <button
              key={orb.label}
              type="button"
              aria-label={orb.label}
              onClick={() => {
                onUnlockAudio();
                setActiveIndex(idx);
              }}
              className="orb-btn absolute flex items-center justify-center w-12 h-12 -translate-x-1/2 -translate-y-1/2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D59B] rounded-full"
              style={{
                left: isMorphing ? "50%" : orb.left,
                top: isMorphing ? "50%" : orb.top,
                opacity: isMorphing ? 0 : 1,
                pointerEvents: isMorphing ? "none" : "auto",
                transition: isMorphing
                  ? "left 750ms cubic-bezier(0.2,0,0,1), top 750ms cubic-bezier(0.2,0,0,1), opacity 750ms ease-out"
                  : undefined,
              }}
            >
              <span
                className="orb-halo absolute w-10 h-10 rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, rgba(243,213,155,0.45) 0%, rgba(243,213,155,0) 70%)",
                  animationDelay: orb.haloDelay,
                }}
              />
              <span
                className={`w-4 h-4 rounded-full bg-[#F3D59B] ${
                  isOpened ? "" : "orb-idle"
                }`}
                style={{
                  animationDelay: orb.haloDelay,
                  transform: isOpened ? "scale(1.25)" : undefined,
                  boxShadow: isOpened
                    ? "0 0 26px rgba(243,213,155,1)"
                    : "0 0 18px rgba(243,213,155,0.85)",
                }}
              />
            </button>
          );
        })}

        {/* Final Morphing CTA Button */}
        {allLit && (
          <div className="absolute inset-0 flex items-center justify-center px-4">
            <button
              type="button"
              onClick={handleEnterLetter}
              className={`inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-[#F3D59B]/15 backdrop-blur-md border border-[#F3D59B]/70 text-[#F3D59B] hover:bg-[#F3D59B]/25 hover:border-[#F3D59B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D59B] cursor-pointer ${
                showCta ? "opacity-100 scale-100" : "opacity-0 scale-95"
              }`}
              style={{
                boxShadow: "0 0 28px rgba(243,213,155,0.28)",
                transition:
                  "opacity 600ms cubic-bezier(0.2,0,0,1), transform 600ms cubic-bezier(0.2,0,0,1), background-color 250ms ease-out",
              }}
            >
              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[15px] leading-[22px] tracking-[0.25px] font-medium">
                Wrote smth small just for you →
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Progress Counter */}
      <footer className="text-center pb-4">
        <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#C4C6D3]">
          {count} of 5 lights lit
        </span>
      </footer>

      {/* Frosted-Glass Thought Card Modal */}
      {activeIndex !== null && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
          className="fixed inset-0 z-30 flex items-center justify-center px-6 bg-[#0B0E17]/55 backdrop-blur-sm transition-opacity duration-250 ease-out"
        >
          <article
            className="w-full max-w-sm rounded-[24px] bg-[#221728]/85 backdrop-blur-md border border-[#F3D59B]/35 p-6 text-[#F8F5F0]"
            style={{ boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}
          >
            <header className="flex items-center justify-between gap-4 mb-4">
              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium tracking-[0.5px] text-[#F3D59B]">
                Light {activeIndex + 1} of 5
              </span>
              <button
                type="button"
                aria-label="Close card"
                onClick={handleCloseModal}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#181B25]/80 backdrop-blur-md border border-[#382C3E] text-[#C4C6D3] hover:text-[#F8F5F0] hover:border-[#F3D59B]/50 transition-colors duration-250 ease-out cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </header>

            <div className="mb-6">
              <p className="font-['Cormorant_Garamond',serif] text-2xl leading-8 font-medium text-[#F8F5F0] text-pretty">
                {CONSTELLATION_ORBS[activeIndex].thought}
              </p>
            </div>

            <footer className="flex justify-end">
              <button
                type="button"
                onClick={handleCloseModal}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#F3D59B]/15 border border-[#F3D59B]/50 text-[#F3D59B] hover:bg-[#F3D59B]/25 transition-colors duration-250 ease-out cursor-pointer"
              >
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium tracking-[0.5px]">
                  Keep glowing →
                </span>
              </button>
            </footer>
          </article>
        </div>
      )}
    </section>
  );
}