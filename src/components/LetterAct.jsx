import { useState } from "react";
import { LETTER_BEATS } from "../data/content";

export default function LetterAct({ onStartSong }) {
  const [currentBeat, setCurrentBeat] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  const isLastBeat = currentBeat >= LETTER_BEATS.length - 1;

  const handleStageTap = (e) => {
    if (e.target.closest("#play-song-btn")) return;
    if (!isLastBeat) {
      setCurrentBeat((prev) => prev + 1);
    }
  };

  const handlePlayClick = (e) => {
    e.stopPropagation();
    setIsExiting(true);
    setTimeout(() => {
      onStartSong();
    }, 420);
  };

  return (
    <section
      id="act-2"
      onClick={handleStageTap}
      className={`relative z-10 min-h-screen w-full flex flex-col justify-between px-6 py-12 cursor-pointer transition-opacity duration-400 ${
        isExiting ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="w-full max-w-xl mx-auto flex-1 flex flex-col justify-center gap-6 py-8">
        {LETTER_BEATS.slice(0, currentBeat + 1).map((text, idx) => {
          const isCurrent = idx === currentBeat;
          const isBridgeBeat = idx === LETTER_BEATS.length - 1;

          return (
            <p
              key={idx}
              className={`font-['Plus_Jakarta_Sans',sans-serif] text-[19px] leading-[33px] tracking-[0.1px] text-pretty transition-opacity duration-600 ease-[cubic-bezier(0.2,0,0,1)] ${
                isBridgeBeat ? "text-[#F3D59B]" : "text-[#F8F5F0]"
              } ${isCurrent ? "opacity-100" : "opacity-40"}`}
            >
              {text}
            </p>
          );
        })}

        {isLastBeat && (
          <div className="pt-4 flex justify-center transition-opacity duration-600 ease-[cubic-bezier(0.2,0,0,1)]">
            <button
              id="play-song-btn"
              type="button"
              onClick={handlePlayClick}
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-[#1E1324]/85 backdrop-blur-md border border-[#F3D59B]/65 text-[#F3D59B] hover:bg-[#F3D59B]/20 hover:border-[#F3D59B] transition-colors duration-250 ease-out cursor-pointer"
              style={{ boxShadow: "0 0 28px rgba(243,213,155,0.22)" }}
            >
              <span
                className="material-symbols-outlined text-2xl vinyl-spinning"
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                album
              </span>
              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[15px] leading-[22px] tracking-[0.25px] font-medium">
                Play
              </span>
            </button>
          </div>
        )}
      </div>

      {!isLastBeat && (
        <footer className="text-center pb-4 float-cue">
          <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#C4C6D3]">
            Tap anywhere to continue
          </span>
        </footer>
      )}
    </section>
  );
}