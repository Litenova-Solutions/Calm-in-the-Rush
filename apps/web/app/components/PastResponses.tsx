// Client boundary: the panel moves focus and listens for Escape in the browser.
'use client';

import { type CSSProperties, type RefObject, useEffect, useId, useMemo, useRef } from 'react';
import { MessageCircle, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { VisitorResponse } from '@/lib/content/experience';
import type { HistoryCopy } from '@/lib/content/strings';

import { CalmFace } from './CalmFace';
import { calmLevel } from './CalmSlider';

/**
 * The visitor's past answers from the reflection screen, newest first: how calm they felt,
 * when, and the sentence they wrote. It covers the screen it was opened from and hands focus
 * back to the opener when it closes.
 */
export function PastResponses({
  responses,
  copy,
  levels,
  returnFocusRef,
  onClose,
}: {
  responses: readonly VisitorResponse[];
  copy: HistoryCopy;
  levels: readonly string[];
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  // A response from this year reads as a weekday and date; an older one also names its year.
  const formatDate = useMemo(() => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    };
    const thisYear = new Intl.DateTimeFormat(copy.dateLocale, options);
    const otherYear = new Intl.DateTimeFormat(copy.dateLocale, { ...options, year: 'numeric' });
    const currentYear = new Date().getFullYear();
    return (date: Date) => (date.getFullYear() === currentYear ? thisYear : otherYear).format(date);
  }, [copy.dateLocale]);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    const opener = returnFocusRef.current;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('keydown', close);
      opener?.focus({ preventScroll: true });
    };
  }, [onClose, returnFocusRef]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="no-scrollbar absolute inset-0 z-40 overflow-y-auto overscroll-contain bg-background motion-safe:animate-sheet-in motion-reduce:animate-screen-fade"
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-background/85 px-4 pt-overlay pb-4 backdrop-blur-md">
        <div className="pt-2">
          <h2
            ref={headingRef}
            id={titleId}
            tabIndex={-1}
            className="text-2xl font-normal tracking-tight outline-none"
          >
            {copy.title}
          </h2>
          <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
            {copy.description}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          aria-label={copy.close}
          onClick={onClose}
          className="size-11 shrink-0 rounded-full bg-muted/70 hover:bg-muted"
        >
          <X className="size-5" aria-hidden />
        </Button>
      </div>
      <ol className="flex flex-col gap-3 px-4 pb-screen">
        {responses.map((response, index) => {
          const answeredAt = new Date(response.answeredAt);
          return (
            <li
              key={response.id}
              className="flex gap-4 rounded-3xl bg-card px-4 py-4 ring-1 ring-foreground/8 motion-safe:animate-rise-in"
              // Only the first few arrive in sequence; a long history should not keep the eye waiting.
              style={{ '--stagger-index': Math.min(index, 6) } as CSSProperties}
            >
              {response.calm === null ? (
                <span
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted"
                >
                  <MessageCircle className="size-5 text-muted-foreground" />
                </span>
              ) : (
                <CalmFace value={response.calm} className="size-11 shrink-0 drop-shadow-sm" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-base leading-snug text-foreground">
                  {response.calm === null ? copy.noCalm : calmLevel(levels, response.calm)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <time dateTime={response.answeredAt}>{formatDate(answeredAt)}</time>
                </p>
                {response.oneLiner ? (
                  <p className="mt-3 border-l-2 border-sun-warm/60 pl-3 text-sm leading-relaxed text-pretty break-words text-foreground/90">
                    {response.oneLiner}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
