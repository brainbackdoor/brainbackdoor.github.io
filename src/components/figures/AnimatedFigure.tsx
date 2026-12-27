import { useId, type ReactNode, type RefObject } from 'react';
import type { useFigurePlayback } from './useFigurePlayback';
import './figures.css';

interface Props {
  containerRef: RefObject<HTMLElement | null>;
  title: string;
  caption?: ReactNode;
  children: ReactNode;
  running: boolean;
  variant?: 'default' | 'preview';
  figureId?: string;
  sourceBlockId?: string;
}

interface PlaybackButtonProps {
  playback: ReturnType<typeof useFigurePlayback>;
  title: string;
  lang?: 'ko' | 'en';
}

export function PlaybackButton({ playback, title, lang = 'ko' }: PlaybackButtonProps) {
  if (!playback.toggle) return null;
  const label = lang === 'en' ? (playback.paused ? 'Resume' : 'Pause') : (playback.paused ? '계속' : '멈춤');
  return <button type="button" className="figure-playback" aria-label={label + ' · ' + title}
    onClick={playback.toggle}>{label}</button>;
}

export default function AnimatedFigure({ containerRef, title, caption, children, running, variant = 'default', figureId, sourceBlockId }: Props) {
  const titleId = useId();
  // Search indexes the article text only: drawn labels, captions and static scenes would add words the post never had.
  return <figure className={`animated-figure${variant === 'preview' ? ' animated-figure--preview' : ''}`} data-pagefind-ignore="" ref={containerRef} aria-labelledby={titleId} data-playing={running} data-figure-id={figureId} data-source-block-id={sourceBlockId}>
    {/* The article heading already names the topic; the figure keeps its own name for assistive technology.
        The title stays readable as content too: a screen reader that skips figure names in browse mode still hears it. */}
    <strong id={titleId} className="sr-only">{title}</strong>
    {children}
    {caption && <figcaption>{caption}</figcaption>}
  </figure>;
}
