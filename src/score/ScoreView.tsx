import * as alphaTab from '@coderline/alphatab';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { Score } from './loadScore';

export type ViewMode = 'notation' | 'tab' | 'both';

const PROFILE: Record<ViewMode, alphaTab.StaveProfile> = {
  notation: alphaTab.StaveProfile.Score,
  tab: alphaTab.StaveProfile.Tab,
  both: alphaTab.StaveProfile.ScoreTab,
};

export interface PlayerOptions {
  /** 0.5 … 1.5 */
  speed: number;
  /** Element that scrolls with the cursor; defaults to the page. */
  scrollElement?: HTMLElement | null;
  onFinished?: () => void;
}

export interface ScoreViewHandle {
  playPause(): void;
  stop(): void;
}

interface Props {
  score: Score;
  trackIndex: number;
  mode: ViewMode;
  player?: PlayerOptions;
  dark?: boolean;
}

const base = import.meta.env.BASE_URL;

/** Renders one track with alphaTab; with `player` set, a muted cursor follows the file's tempo and scrolls the page. */
const ScoreView = forwardRef<ScoreViewHandle, Props>(function ScoreView({ score, trackIndex, mode, player, dark }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<alphaTab.AlphaTabApi | null>(null);
  const withPlayer = !!player;

  useEffect(() => {
    if (!host.current) return;
    const s = new alphaTab.Settings();
    s.core.fontDirectory = `${base}font/`;
    s.display.staveProfile = PROFILE[mode];
    if (dark) {
      const c = s.display.resources;
      const fg = alphaTab.model.Color.fromJson('#f2f2f2')!;
      c.mainGlyphColor = fg; c.secondaryGlyphColor = alphaTab.model.Color.fromJson('#bbbbbb')!;
      c.staffLineColor = alphaTab.model.Color.fromJson('#777777')!; c.barSeparatorColor = alphaTab.model.Color.fromJson('#777777')!;
      c.barNumberColor = alphaTab.model.Color.fromJson('#aaaaaa')!; c.scoreInfoColor = fg;
    }
    if (withPlayer) {
      s.player.playerMode = alphaTab.PlayerMode.EnabledSynthesizer;
      s.player.soundFont = `${base}soundfont/sonivox.sf2`;
      s.player.enableCursor = true;
      s.player.scrollMode = alphaTab.ScrollMode.Continuous;
      s.player.scrollOffsetY = -80;
      if (player?.scrollElement) s.player.scrollElement = player.scrollElement;
    }
    const a = new alphaTab.AlphaTabApi(host.current, s);
    api.current = a;
    a.masterVolume = 0; // never make sound, the cursor only drives scrolling
    if (player?.onFinished) a.playerFinished.on(player.onFinished);
    a.renderScore(score, [trackIndex]);
    return () => { a.destroy(); api.current = null; };
    // Re-create on score/track/mode/theme change; speed is applied below without re-rendering.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score, trackIndex, mode, withPlayer, dark]);

  useEffect(() => {
    if (api.current && player) api.current.playbackSpeed = player.speed;
  }, [player?.speed]);

  useImperativeHandle(ref, () => ({
    playPause: () => { if (api.current?.isReadyForPlayback) api.current.playPause(); },
    stop: () => api.current?.stop(),
  }), []);

  return <div ref={host} className="score" />;
});

export default ScoreView;
