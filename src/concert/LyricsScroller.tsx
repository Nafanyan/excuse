import { useEffect, useRef } from 'react';

interface Props { text: string; playing: boolean; /** pixels per second */ speed: number }

/** Lyrics have no bars, so they scroll at a speed the musician sets. */
export default function LyricsScroller({ text, playing, speed }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!playing || !box.current) return;
    let last = performance.now(), frame = 0, carry = 0;
    const step = (now: number) => {
      const el = box.current;
      if (!el) return;
      carry += ((now - last) / 1000) * speed;
      last = now;
      const whole = Math.floor(carry);
      if (whole) { el.scrollTop += whole; carry -= whole; }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed]);

  return (
    <div ref={box} className="lyrics-scroll">
      <pre className="lyrics">{text || 'Текста нет.'}</pre>
    </div>
  );
}
