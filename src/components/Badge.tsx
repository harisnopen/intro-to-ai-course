// The six module badges, the "AI ready" badge for earning all six, and the picture each short course uses.
// Drawn as SVG so they stay sharp on screen and on the printed certificate.
import type { ComponentChildren } from 'preact';
import { COURSES, MODULES, type CourseId } from '../shared/course';

interface Look { strong: string; tint: string; ink: string; icon: string }
/** One per module, in module order. `icon` is a line drawing on a 24-unit grid. */
export const BADGES: Look[] = [
  { strong: '#3D3AED', tint: '#ECECFE', ink: '#2A27B8', icon: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18M12 10a2 2 0 100 4 2 2 0 000-4z' },
  { strong: '#1F9D6B', tint: '#D7F5E6', ink: '#0B5B3A', icon: 'M4 17l5-6 4 3 7-9M4 17h.01M9 11h.01M13 14h.01M20 5h.01M4 21h16' },
  { strong: '#7A3FE0', tint: '#EFE6FD', ink: '#4B1FA3', icon: 'M5 4h14a2 2 0 012 2v8a2 2 0 01-2 2h-7l-5 4v-4H5a2 2 0 01-2-2V6a2 2 0 012-2zM8 8l2.5 2L8 12M13 12h3' },
  { strong: '#E0862B', tint: '#FFE9D2', ink: '#8A4B08', icon: 'M3.5 11.5L12 4l8.5 7.5M6 10v10h12V10M10 20v-5h4v5' },
  { strong: '#2F7FD6', tint: '#DDEBFB', ink: '#134C8C', icon: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z' },
  { strong: '#0F1728', tint: '#C9CCFB', ink: '#0F1728', icon: 'M12 3c3 2 5 5.5 5 9l-2 3H9l-2-3c0-3.5 2-7 5-9zM12 9.5h.01M9 15l-2 4 3-1M15 15l2 4-3-1M12 18v3' },
];
const LOCKED = { strong: '#E3E6EC', tint: '#F5F6F8', ink: '#8C95A6' };
const STAR = 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z';
/** What Mira says when a badge is earned. */
export const BADGE_LINES = [
  'You can now tell what is AI and what is not. That is where everyone starts.',
  'You just trained a model yourself. Now you know where its mistakes come from.',
  'You just wrote a prompt a professional would write. That one is yours to keep.',
  'You know which tool fits which job. That saves you time every day.',
  'You can spot the warning signs. Slow down, check, and you stay in control.',
  'All six modules done. Your certificate is waiting for you.',
];

function Medal({ look, icon, size, earned, dots, label }: { look: { strong: string; tint: string; ink: string }; icon: string; size: number; earned: boolean; dots?: boolean; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 140 140" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} style={{ flex: 'none', display: 'block' }}>
      <circle cx="70" cy="70" r="68" fill={look.strong} />
      <circle cx="70" cy="70" r="55" fill={look.tint} stroke="#fff" stroke-width="4" />
      {dots
        ? [['#B9BBFB', 70, 8.5], ['#6EE7B0', 123.3, 39.2], ['#D3BDF7', 123.3, 100.8], ['#FFCB94', 70, 131.5], ['#A9CCF3', 16.7, 100.8], ['#FFFFFF', 16.7, 39.2]].map(([c, x, y]) => <circle cx={x} cy={y} r="3.5" fill={c as string} />)
        : <circle cx="70" cy="70" r="62" fill="none" stroke={earned ? '#fff' : '#B5BCC9'} stroke-width="1.5" stroke-dasharray="2 6" stroke-linecap="round" />}
      <g transform="translate(40 40) scale(2.5)" fill="none" stroke={look.ink} stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d={icon} /></g>
    </svg>
  );
}

/** The badge of module `n` (1 to 6), in colour once earned. */
export const Badge = ({ n, size = 68, earned = true }: { n: number; size?: number; earned?: boolean }) =>
  <Medal look={earned ? BADGES[n - 1] : LOCKED} icon={BADGES[n - 1].icon} size={size} earned={earned} />;

/** For earning all six: one dot for each module badge. */
export const ReadyBadge = ({ size = 112, label }: { size?: number; label?: string }) =>
  <Medal look={{ strong: '#0F1728', tint: '#6EE7B0', ink: '#0F1728' }} icon={STAR} size={size} earned dots label={label} />;

// The short courses: three badges each, in the course's own colour.
const COURSE_BADGES: Record<CourseId, { strong: string; tint: string; ink: string; icons: string[] }> = {
  work: { strong: '#3D3AED', tint: '#ECECFE', ink: '#2A27B8', icons: ['M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', 'M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2', 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3'] },
  parents: { strong: '#1F9D6B', tint: '#D7F5E6', ink: '#0B5B3A', icons: ['M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4.5 4.5', 'M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13', 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z'] },
  business: { strong: '#E0862B', tint: '#FFE9D2', ink: '#8A4B08', icons: ['M4 10v4h3l8 4V6l-8 4zM18 9.5a3 3 0 010 5M7 14l1 5h2.5l-1-5', 'M4 5h11a2 2 0 012 2v5a2 2 0 01-2 2H9l-4 3v-3H4a2 2 0 01-2-2V7a2 2 0 012-2zM19 10h1a2 2 0 012 2v4a2 2 0 01-2 2h-1v2l-3-2h-3', 'M4 18h16M4 18L3 8l5 4 4-7 4 7 5-4-1 10'] },
};
/** The badge of module `n` (1 to 3) of a short course. */
export const CourseBadge = ({ course, n, size = 68, earned = true }: { course: CourseId; n: number; size?: number; earned?: boolean }) =>
  <Medal look={earned ? COURSE_BADGES[course] : LOCKED} icon={COURSE_BADGES[course].icons[n - 1]} size={size} earned={earned} />;

/** The card shown at the moment a module is finished, in the main course or a short one. */
export function NewBadge({ n, course }: { n: number; course?: CourseId }) {
  return (
    <div class="newbadge night" role="status">
      {course ? <CourseBadge course={course} n={n} size={84} /> : <Badge n={n} size={84} />}
      <div class="col" style={{ gap: '5px', minWidth: 0 }}>
        <span class="eyebrow">New badge</span>
        <b>{course ? COURSES[course].modules[n - 1].badge : MODULES[n - 1].badge}</b>
        <span class="muted">“{course ? 'Another module done. You are one step closer to this course’s certificate.' : BADGE_LINES[n - 1]}”</span>
      </div>
    </div>
  );
}

const draw = (path: ComponentChildren) => <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{path}</svg>;
/** Each short course has its own colour and picture. */
export const COURSE_LOOK: Record<CourseId, { tint: string; ink: string; icon: ComponentChildren }> = {
  work: { tint: '#ECECFE', ink: '#2A27B8', icon: draw(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18" /></>) },
  parents: { tint: '#D7F5E6', ink: '#0B5B3A', icon: draw(<><circle cx="8" cy="7" r="3" /><circle cx="17" cy="10" r="2" /><path d="M2 20c0-3.5 2.5-6 6-6s6 2.5 6 6M14 20c0-2.5 1.2-4 3-4s3 1.5 3 4" /></>) },
  business: { tint: '#FFE9D2', ink: '#8A4B08', icon: draw(<><path d="M4 10l1.5-6h13L20 10M4 10v10h16V10M4 10h16M10 20v-5h4v5" /></>) },
};
