/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LostBoyMazeGL, MazeControlRef } from './components/LostBoyMazeGL';
import { PayPalCubeAd } from './components/PayPalCubeAd';
import { loadLostBoySpritesheet, LostBoyTextureSet } from './lib/cubeTextures';
import { ROOM_NAMES } from './lib/prankData';
import {
  playClick,
  playCrashCut,
  preloadLostBoyMusic,
  setLostBoyMusicBrightness,
  startLostBoyMidi,
  stopLostBoyMidi,
  unlockLostBoyMusic,
} from './lib/sounds';

const BLACKOUT_DURATION_MS = 10 * 60 * 1000; // 10 minutes to reach full black

export default function App() {
  const controlRef = useRef<MazeControlRef>({
    forward: false,
    back: false,
    strafeLeft: false,
    strafeRight: false,
    left: false,
    right: false,
  });
  const brightnessRef = useRef(1);

  const [adOpen, setAdOpen] = useState(true);
  const [adDismissed, setAdDismissed] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [preloadedTextures, setPreloadedTextures] = useState<LostBoyTextureSet | null>(null);
  const [started, setStarted] = useState(false);
  const [brightness, setBrightness] = useState(1);
  const [crashed, setCrashed] = useState(false);
  const [terminated, setTerminated] = useState(false);
  const [roomIdx, setRoomIdx] = useState(0);

  // Smooth fade-in and fade-out Android Toast state
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const toastHideTimerRef = useRef<number | null>(null);
  const toastClearTimerRef = useRef<number | null>(null);

  // Preload all spritesheet textures AND the theme MP3 upfront while the intro ad is visible
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadLostBoySpritesheet()
        .then((set) => {
          if (!cancelled) setPreloadedTextures(set);
        })
        .catch(() => {
          // Proceed even if spritesheet fails to avoid locking the app
        }),
      preloadLostBoyMusic(),
    ]).then(() => {
      if (!cancelled) setAssetsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastHideTimerRef.current) window.clearTimeout(toastHideTimerRef.current);
    if (toastClearTimerRef.current) window.clearTimeout(toastClearTimerRef.current);
    setToastMsg(msg);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setToastVisible(true);
      });
    });
    toastHideTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
      toastClearTimerRef.current = window.setTimeout(() => {
        setToastMsg(null);
      }, 420);
    }, 2000);
  }, []);

  useEffect(() => {
    return () => {
      stopLostBoyMidi();
      if (toastHideTimerRef.current) window.clearTimeout(toastHideTimerRef.current);
      if (toastClearTimerRef.current) window.clearTimeout(toastClearTimerRef.current);
    };
  }, []);

  // Begin Lost Boy only once the falling ad has finished AND all textures + music are loaded
  useEffect(() => {
    if (!adDismissed || !assetsReady || started || crashed || terminated) return;
    setStarted(true);
    startLostBoyMidi(() => brightnessRef.current);
  }, [adDismissed, assetsReady, crashed, started, terminated]);

  // 10-minute linear brightness decay + subtle music slowdown -> crash once fully black
  useEffect(() => {
    if (!started || crashed || terminated) return;
    const startTime = performance.now();

    const interval = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const next = Math.max(0, 1 - elapsed / BLACKOUT_DURATION_MS);
      brightnessRef.current = next;
      setBrightness(next);
      setLostBoyMusicBrightness(next);

      if (next <= 0) {
        window.clearInterval(interval);
        playCrashCut();
        setCrashed(true);
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [crashed, started, terminated]);

  const handleCloseStart = useCallback(() => {
    playClick();
    unlockLostBoyMusic();
  }, []);

  const handleDismissAd = useCallback(() => {
    setAdOpen(false);
    setAdDismissed(true);
  }, []);

  const handleReachExit = useCallback(() => {
    setRoomIdx((prev) => {
      const next = prev + 1;
      showToast(ROOM_NAMES[next % ROOM_NAMES.length]);
      return next;
    });
  }, [showToast]);

  const bindHold = (dir: 'forward' | 'back' | 'strafeLeft' | 'strafeRight' | 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      controlRef.current[dir] = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      controlRef.current[dir] = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    },
    onPointerCancel: () => {
      controlRef.current[dir] = false;
    },
    onLostPointerCapture: () => {
      controlRef.current[dir] = false;
    },
  });

  if (terminated) {
    return <main className="w-full h-full bg-black" />;
  }

  return (
    <main className="w-full h-full bg-black text-white relative overflow-hidden">
      {/* Startup green screen with bouncing WebGL PayPal cube + falling transparent ad overlay */}
      {adOpen && (
        <PayPalCubeAd
          onCloseStart={handleCloseStart}
          onDismiss={handleDismissAd}
        />
      )}

      {/* Lost Boy OpenGL maze renders only after all textures & music are fully preloaded */}
      {started && !crashed && (
        <LostBoyMazeGL
          controlRef={controlRef}
          brightnessRef={brightnessRef}
          preloadedTextures={preloadedTextures}
          onReachExit={handleReachExit}
        />
      )}

      {/* Movement D-pad pinned bottom-left, turning buttons pinned bottom-right */}
      {started && !crashed && (
        <div
          data-room={roomIdx}
          className="fixed bottom-4 inset-x-4 z-20 flex items-end justify-between pointer-events-none select-none"
        >
          {/* Movement-only D-pad (forward, back, strafe left, strafe right) */}
          <div className="grid grid-cols-3 grid-rows-3 gap-0.5 w-[138px] h-[138px] pointer-events-auto">
            <div />
            <button
              type="button"
              aria-label="Move forward"
              {...bindHold('forward')}
              className="a-btn w-[44px] h-[44px] text-[14px] touch-none flex items-center justify-center rounded-b-none"
            >
              ▲
            </button>
            <div />

            <button
              type="button"
              aria-label="Strafe left"
              {...bindHold('strafeLeft')}
              className="a-btn w-[44px] h-[44px] text-[14px] touch-none flex items-center justify-center rounded-r-none"
            >
              ◀
            </button>
            <div />
            <button
              type="button"
              aria-label="Strafe right"
              {...bindHold('strafeRight')}
              className="a-btn w-[44px] h-[44px] text-[14px] touch-none flex items-center justify-center rounded-l-none"
            >
              ▶
            </button>

            <div />
            <button
              type="button"
              aria-label="Move backward"
              {...bindHold('back')}
              className="a-btn w-[44px] h-[44px] text-[14px] touch-none flex items-center justify-center rounded-t-none"
            >
              ▼
            </button>
            <div />
          </div>

          {/* Turn left / right buttons pinned bottom-right */}
          <div className="flex gap-2 pointer-events-auto pb-1">
            <button
              type="button"
              aria-label="Turn left"
              {...bindHold('left')}
              className="a-btn w-[52px] h-[52px] text-[15px] touch-none flex items-center justify-center"
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Turn right"
              {...bindHold('right')}
              className="a-btn w-[52px] h-[52px] text-[15px] touch-none flex items-center justify-center"
            >
              ▶
            </button>
          </div>
        </div>
      )}

      {/* Full-screen brightness decay overlay (fades entire app to black over 10 minutes) */}
      {started && !crashed && brightness < 1 && (
        <div
          aria-hidden="true"
          style={{ opacity: Math.min(1, Math.max(0, 1 - brightness)) }}
          className="pointer-events-none fixed inset-0 z-30 bg-black"
        />
      )}

      {/* Stock Android 2.2/2.3 Force Close crash dialog shown after reaching full blackout */}
      {crashed && (
        <div
          role="alertdialog"
          aria-label="Application Error"
          className="fixed inset-0 z-[70] bg-black flex items-center justify-center p-4"
        >
          <div className="a-dialog w-full max-w-[320px] overflow-hidden flex flex-col">
            <div className="a-dialog-title px-3 py-2.5">
              <span className="text-[16px] font-bold text-white">Sorry!</span>
            </div>
            <div className="p-3.5 text-[13px] text-[#e8e8e8] leading-snug">
              The application Lost Boy (process com.lostboy.port) has stopped unexpectedly. Please try again.
            </div>
            <div className="a-dialog-footer p-1.5 flex justify-center">
              <button
                type="button"
                onClick={() => setTerminated(true)}
                className="a-btn px-6 py-2 text-[13px]"
              >
                Force close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smooth fading stock Android Toast */}
      {toastMsg && started && !crashed && (
        <div
          role="status"
          className={`a-toast pointer-events-none fixed bottom-44 left-1/2 z-[60] bg-[#1f1f1f] border border-[#666666] rounded-[4px] px-3.5 py-1.5 text-[12px] text-white shadow-lg max-w-[85vw] text-center ${
            toastVisible ? 'a-toast-visible' : 'a-toast-hidden'
          }`}
        >
          {toastMsg}
        </div>
      )}
    </main>
  );
}
