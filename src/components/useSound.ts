"use client";
import { useCallback, useRef } from "react";

export function useSound() {
  const ctxRef = useRef<AudioContext | null>(null);

  const getCtx = useCallback((): AudioContext => {
    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
    }
    if (ctxRef.current.state === "suspended") {
      ctxRef.current.resume();
    }
    return ctxRef.current;
  }, []);

  const tone = useCallback(
    (
      ctx: AudioContext,
      freq: number,
      startAt: number,
      duration: number,
      gain = 0.3,
      type: OscillatorType = "sine"
    ) => {
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startAt);
      vol.gain.setValueAtTime(0, startAt);
      vol.gain.linearRampToValueAtTime(gain, startAt + 0.01);
      vol.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.01);
    },
    []
  );

  const playWorkComplete = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;
      tone(ctx, 523, now, 0.25);          // C5
      tone(ctx, 659, now + 0.2, 0.35);   // E5
    } catch {
      // Silently fail — AudioContext may be blocked
    }
  }, [getCtx, tone]);

  const playBreakComplete = useCallback(() => {
    try {
      const ctx = getCtx();
      tone(ctx, 440, ctx.currentTime, 0.7, 0.25); // A4, soft bell
    } catch {
      // Silently fail
    }
  }, [getCtx, tone]);

  const playTick = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.type = "square";
      osc.frequency.setValueAtTime(1200, now);
      vol.gain.setValueAtTime(0.015, now);
      vol.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.start(now);
      osc.stop(now + 0.03);
    } catch {
      // Silently fail
    }
  }, [getCtx]);

  return { playWorkComplete, playBreakComplete, playTick };
}
