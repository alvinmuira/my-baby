import { useRef, useState } from "react";
import StarfieldCanvas from "./components/StarfieldCanvas";
import ConstellationAct from "./components/ConstellationAct";
import LetterAct from "./components/LetterAct";
import SongClimaxAct from "./components/SongClimaxAct";

export default function App() {
  const [act, setAct] = useState("constellation"); // "constellation" | "letter" | "song"

  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const musicGainRef = useRef(null);

  const unlockAudio = () => {
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
          audioCtxRef.current = new Ctx();
        }
      }
      if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume();
      }
      if (audioRef.current && audioRef.current.getAttribute("src")) {
        const p = audioRef.current.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
          }).catch(() => {});
        }
      }
    } catch (e) {}
  };

  return (
    <>
      {/* Place your MP3 at public/be-my-baby.mp3 and set src="/be-my-baby.mp3" when ready */}
      <audio ref={audioRef} src="/audio/be-my-baby.mp3" preload="auto" loop />

      <main
        className={`relative min-h-screen w-full flex flex-col justify-between overflow-hidden transition-colors duration-600 ease-[cubic-bezier(0.2,0,0,1)] ${
          act === "constellation" ? "bg-[#0B0E17]" : "bg-[#1E1324]"
        }`}
      >
        <StarfieldCanvas />

        <div
          className={`pointer-events-none fixed top-1/2 left-1/2 w-80 h-80 rounded-full transition-opacity duration-600 z-0 ${
            act === "song" ? "ambient-bloom opacity-100" : "opacity-0"
          }`}
          style={{
            background:
              "radial-gradient(circle, rgba(226,149,149,0.28) 0%, rgba(243,213,155,0.16) 45%, rgba(30,19,36,0) 75%)",
            transform: "translate(-50%, -50%)",
          }}
          aria-hidden="true"
        />

        {act === "constellation" && (
          <ConstellationAct
            onUnlockAudio={unlockAudio}
            onComplete={() => setAct("letter")}
          />
        )}

        {act === "letter" && (
          <LetterAct onStartSong={() => setAct("song")} />
        )}

        {act === "song" && (
          <SongClimaxAct
            audioRef={audioRef}
            audioCtxRef={audioCtxRef}
            musicGainRef={musicGainRef}
          />
        )}
      </main>
    </>
  );
}