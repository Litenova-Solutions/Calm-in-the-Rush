// Client boundary: the panel moves focus, scrolls to days and listens for Escape in the browser.
'use client';

import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type LucideIcon, Moon, Sun, Sunrise, Sunset, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { VisitorResponse } from '@/lib/content/experience';
import type { HistoryCopy, PartOfDay } from '@/lib/content/strings';

import { CalmFace } from './CalmFace';
import { calmLevel } from './CalmSlider';

const partIcons: Record<PartOfDay, LucideIcon> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Sunset,
  night: Moon,
};

/** The tint of each part's icon. The icon and its name say which part it is; the tint helps. */
const partTints: Record<PartOfDay, string> = {
  morning: 'text-part-morning',
  afternoon: 'text-part-afternoon',
  evening: 'text-part-evening',
  night: 'text-part-night',
};

/** How long a day stays highlighted after the visitor picks it on the chart. */
const highlightMs = 1800;

/** How many days with answers the list shows at first, and adds each time it shows earlier ones. */
const daysPerPage = 14;

/** How many days the week chart covers, ending today. */
const chartDays = 7;

/** The part of the day by the local clock: morning from 5, afternoon from 12, evening from 17. */
export function partOfDay(date: Date): PartOfDay {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

/** The local calendar day, as YYYY-MM-DD: the same key for every answer given that day. */
function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Sets the position of an element that arrives after its earlier siblings. */
function staggerStyle(index: number): CSSProperties {
  // Only the first few arrive in sequence; a long history should not keep the eye waiting.
  return { '--stagger-index': Math.min(index, 6) } as CSSProperties;
}

/** Starts a word with a capital: Dutch writes weekdays in lower case, but a label still starts big. */
function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** The date and time words for one locale: day headings, clock times and short weekdays. */
function useDateWords(copy: HistoryCopy) {
  return useMemo(() => {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const day = new Intl.DateTimeFormat(copy.dateLocale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const dayWithYear = new Intl.DateTimeFormat(copy.dateLocale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const time = new Intl.DateTimeFormat(copy.dateLocale, { hour: '2-digit', minute: '2-digit' });
    const weekday = new Intl.DateTimeFormat(copy.dateLocale, { weekday: 'short' });
    return {
      /** Today, Yesterday, or the weekday and date, with the year when it is not this year. */
      dayHeading(date: Date): string {
        if (dayKey(date) === dayKey(now)) return copy.today;
        if (dayKey(date) === dayKey(yesterday)) return copy.yesterday;
        const format = date.getFullYear() === now.getFullYear() ? day : dayWithYear;
        return capitalize(format.format(date), copy.dateLocale);
      },
      time: (date: Date) => time.format(date),
      weekday: (date: Date) => capitalize(weekday.format(date).replace('.', ''), copy.dateLocale),
    };
  }, [copy]);
}

type DateWords = ReturnType<typeof useDateWords>;

/** One day of the week chart: its average calm, or null when no calm answer was given that day. */
type ChartDay = { key: string; date: Date; average: number | null; count: number };

/** The last `chartDays` days ending today, each with the average of its calm answers. */
function weekOfCalm(responses: readonly VisitorResponse[]): ChartDay[] {
  const today = new Date();
  return Array.from({ length: chartDays }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (chartDays - 1 - index));
    const key = dayKey(date);
    const values = responses.flatMap((response) =>
      response.calm !== null && dayKey(new Date(response.answeredAt)) === key
        ? [response.calm]
        : [],
    );
    const average = values.length
      ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
      : null;
    return { key, date, average, count: values.length };
  });
}

/**
 * Chart geometry in SVG units. The chart scales with the panel width, so these only set
 * proportions: one column per day, a face at the day's average calm, and the weekday below.
 */
const chart = {
  width: 300,
  height: 136,
  columnsLeft: 22,
  columnsRight: 278,
  calmTop: 16,
  calmBottom: 90,
  faceSize: 24,
  labelBaseline: 120,
  todayMark: 130,
} as const;

const columnStep = (chart.columnsRight - chart.columnsLeft) / (chartDays - 1);

function calmY(calm: number): number {
  return chart.calmBottom - (calm / 100) * (chart.calmBottom - chart.calmTop);
}

/**
 * The visitor's average calm on each of the last seven days, as a face on a soft line. Neighbouring
 * days are joined by a solid line; a fainter dashed line crosses days without an answer, so the
 * week reads as one stretch without pretending those days had a value. Picking a day brings up
 * its answers in the list below.
 */
function CalmWeek({
  week,
  copy,
  levels,
  words,
  onSelect,
}: {
  week: readonly ChartDay[];
  copy: HistoryCopy;
  levels: readonly string[];
  words: DateWords;
  onSelect: (key: string) => void;
}) {
  const columns = week.map((day, index) => ({
    ...day,
    x: chart.columnsLeft + index * columnStep,
    y: day.average === null ? null : calmY(day.average),
  }));
  const answered = columns.flatMap((column, index) =>
    column.y === null ? [] : [{ ...column, y: column.y, index }],
  );
  const segments = answered.slice(1).map((to, index) => ({ from: answered[index]!, to }));
  const todayKey = dayKey(new Date());
  const half = chart.faceSize / 2;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        className="block h-auto w-full overflow-visible"
        role="img"
        aria-label={copy.weekSummary}
      >
        {/* A faint track per day, so a day without an answer still has its place. */}
        {columns.map((column) => (
          <line
            key={column.key}
            x1={column.x}
            x2={column.x}
            y1={chart.calmTop - half}
            y2={chart.calmBottom + half}
            stroke="var(--border)"
            strokeWidth="1"
            strokeLinecap="round"
            opacity="0.45"
          />
        ))}
        {segments.map(({ from, to }) => {
          const adjacent = to.index - from.index === 1;
          return (
            <line
              key={`${from.key}-${to.key}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="var(--primary)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={adjacent ? undefined : '3 5'}
              opacity={adjacent ? 0.7 : 0.35}
            />
          );
        })}
        {answered.map((column) => (
          <g key={column.key}>
            {/* A ring of card colour keeps the line from touching the face. */}
            <circle cx={column.x} cy={column.y} r={half + 2} fill="var(--card)" />
            <CalmFace
              value={column.average!}
              x={column.x - half}
              y={column.y - half}
              width={chart.faceSize}
              height={chart.faceSize}
            />
          </g>
        ))}
        {columns.map((column) => {
          const today = column.key === todayKey;
          return (
            <g key={`label-${column.key}`}>
              <text
                x={column.x}
                y={chart.labelBaseline}
                textAnchor="middle"
                fontSize="11"
                fill={today ? 'var(--foreground)' : 'var(--muted-foreground)'}
              >
                {words.weekday(column.date)}
              </text>
              {today ? (
                <circle cx={column.x} cy={chart.todayMark} r="2" fill="var(--primary)" />
              ) : null}
            </g>
          );
        })}
      </svg>
      {/* Each day with answers is also a button over its column, so the whole column is a target. */}
      {answered.map((column) => (
        <button
          key={column.key}
          type="button"
          aria-label={`${words.dayHeading(column.date)}: ${calmLevel(levels, column.average!)}, ${copy.dayAnswers(column.count)}`}
          onClick={() => onSelect(column.key)}
          className="absolute top-0 h-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          style={{
            left: `${((column.x - columnStep / 2) / chart.width) * 100}%`,
            width: `${(columnStep / chart.width) * 100}%`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * The visitor's past answers from the reflection screen: a week of average calm, then every
 * answer grouped by day, newest first, each with the part of the day and the time it was given.
 * The visitor's own words lead each answer. Picking a day on the chart brings up that day. The
 * panel covers the screen it was opened from and hands focus back to the opener when it closes.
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
  const dayIdPrefix = useId();
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const words = useDateWords(copy);
  // The day picked on the chart, highlighted for a moment in the list.
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [shownDays, setShownDays] = useState(daysPerPage);

  const week = useMemo(() => weekOfCalm(responses), [responses]);
  const weekHasCalm = week.some((day) => day.average !== null);

  // Every response grouped by the day it was given, newest day and newest answer first.
  const days = useMemo(() => {
    // Each entry keeps its place in the whole list, so the entries arrive one after another.
    const groups: {
      key: string;
      date: Date;
      entries: { response: VisitorResponse; order: number }[];
    }[] = [];
    for (const [order, response] of responses.entries()) {
      const date = new Date(response.answeredAt);
      const key = dayKey(date);
      const group = groups.at(-1);
      if (group?.key === key) group.entries.push({ response, order });
      else groups.push({ key, date, entries: [{ response, order }] });
    }
    return groups;
  }, [responses]);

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

  useEffect(() => {
    if (!selectedDay) return;
    const timer = window.setTimeout(() => setSelectedDay(null), highlightMs);
    return () => window.clearTimeout(timer);
  }, [selectedDay]);

  // Brings the picked day under the panel's header; without reduced motion it glides there.
  const showDay = (key: string) => {
    setSelectedDay(key);
    const section = document.getElementById(`${dayIdPrefix}-${key}`);
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    section?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  };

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
      <div className="flex flex-col gap-5 px-4 pb-screen">
        {weekHasCalm ? (
          <div
            className="mb-2 rounded-3xl bg-card px-3 pt-4 pb-2 ring-1 ring-foreground/6 motion-safe:animate-rise-in"
            style={staggerStyle(0)}
          >
            <CalmWeek week={week} copy={copy} levels={levels} words={words} onSelect={showDay} />
          </div>
        ) : null}
        {days.slice(0, shownDays).map((day) => (
          <section
            key={day.key}
            id={`${dayIdPrefix}-${day.key}`}
            aria-labelledby={`${dayIdPrefix}-${day.key}-heading`}
            className={cn(
              '-mx-2 scroll-mt-36 rounded-3xl px-2 py-2 transition-colors duration-700',
              day.key === selectedDay && 'bg-muted/60',
            )}
          >
            <h3
              id={`${dayIdPrefix}-${day.key}-heading`}
              className="px-2 text-sm leading-snug text-muted-foreground"
            >
              <time dateTime={day.key}>{words.dayHeading(day.date)}</time>
            </h3>
            {/* A thin line runs through the faces, so the day reads as one stretch of time. */}
            <ol className="relative mt-1 flex flex-col">
              {day.entries.length > 1 ? (
                <span aria-hidden className="absolute top-7 bottom-7 left-6.5 w-px bg-border" />
              ) : null}
              {day.entries.map(({ response, order }) => {
                const answeredAt = new Date(response.answeredAt);
                const part = partOfDay(answeredAt);
                const PartIcon = partIcons[part];
                const level = response.calm === null ? '' : calmLevel(levels, response.calm);
                return (
                  <li
                    key={response.id}
                    className="relative flex gap-3 px-2 py-2.5 motion-safe:animate-rise-in"
                    style={staggerStyle(order + 1)}
                  >
                    {response.calm === null ? (
                      // An answer with only words: a quiet dot keeps its place on the line.
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center"
                      >
                        <span className="z-10 size-2.5 rounded-full bg-border ring-4 ring-background" />
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className="z-10 shrink-0 rounded-full ring-4 ring-background"
                      >
                        <CalmFace value={response.calm} className="size-9" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <PartIcon className={cn('size-3.5', partTints[part])} aria-hidden />
                        <time dateTime={response.answeredAt}>
                          {copy.partsOfDay[part]} {words.time(answeredAt)}
                        </time>
                      </p>
                      {/* The visitor's own words lead; the level word is there when they wrote none. */}
                      {response.oneLiner ? (
                        <p className="mt-1 text-base leading-snug text-pretty break-words text-foreground">
                          {level ? <span className="sr-only">{level}. </span> : null}
                          {response.oneLiner}
                        </p>
                      ) : (
                        <p className="mt-1 text-base leading-snug text-foreground">{level}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
        {days.length > shownDays ? (
          <Button
            type="button"
            variant="ghost"
            className="h-11 self-center rounded-full px-5 font-normal text-muted-foreground"
            onClick={() => setShownDays((count) => count + daysPerPage)}
          >
            {copy.showEarlier}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
