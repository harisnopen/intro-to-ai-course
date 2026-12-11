// The three short extra courses: an overview page for each, and their lessons, tasks and certificates.
import { MiraHead } from '../components/Mira';
import { Back, Link } from '../components/ui';
import { COURSES, courseItems, coursePath, lessonOf, type CourseId } from '../shared/course';
import type { PageProps } from '../main';
import { lang, t } from '../i18n';
import { Certificate } from './Certificate';
import { CourseBadge, NewBadge } from '../components/Badge';
import { Lesson } from './Lesson';
import { Choose } from './Task';

type P = PageProps & { course: CourseId };

function Overview({ me, course }: P) {
  const c = COURSES[course], steps = courseItems(course);
  const next = steps.find((i) => !me.done.includes(i));
  const count = steps.filter((i) => me.done.includes(i)).length;
  return (
    <div class="page narrow">
      <div class="top"><Back to="/home" label="Back to my course" /><div class="titles"><span class="eyebrow">Short course</span><h1>{c.title}</h1></div></div>

      <div class="card night" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: '24px', padding: '28px' }}>
        <MiraHead size={96} />
        <div class="col" style={{ flex: '1 1 320px', gap: '12px' }}>
          <span class="eyebrow">{next ? t('{n} of {total} steps done', { n: count, total: steps.length }) : 'Course complete'}</span>
          <p style={{ fontSize: '18px', maxWidth: '52ch' }}>{c.about}</p>
          <div class="row" style={{ gap: '12px' }}>
            {next
              ? <Link to={coursePath(next)} class="btn light">{count === 0 ? 'Start the course' : 'Continue'}</Link>
              : <Link to={`/course/${course}/certificate`} class="btn light">See my certificate</Link>}
          </div>
        </div>
      </div>

      <div class="card">
        <h2 style={{ fontSize: '18px' }}>Badges</h2>
        <div class="badges">
          {c.modules.map((m, i) => { const won = me.done.includes(`${course}.${i + 1}.lesson`) && me.done.includes(`${course}.${i + 1}.task`); return <div class={`badge ${won ? 'won' : ''}`}><CourseBadge course={course} n={i + 1} earned={won} />{m.badge}</div>; })}
        </div>
      </div>

      <div class="col">
        {c.modules.map((m, i) => {
          const n = i + 1, lessonDone = me.done.includes(`${course}.${n}.lesson`), taskDone = me.done.includes(`${course}.${n}.task`);
          const done = lessonDone && taskDone, isNext = Boolean(next?.startsWith(`${course}.${n}.`));
          return (
            <Link to={isNext ? coursePath(next!) : `/course/${course}/lesson/${n}`} class={`module ${done ? 'done' : isNext || lessonDone ? 'live' : ''} ${isNext ? 'next' : ''}`}>
              <span class="n">{done ? <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg> : n}</span>
              <div class="col" style={{ gap: '2px' }}><b style={{ fontSize: '17px' }}>{lessonOf(lang, n, course).title}</b><span class="muted" style={{ fontSize: '14px' }}>{m.task.title}</span></div>
              <span class="s">{done ? 'Done' : isNext ? 'Up next' : lessonDone ? 'In progress' : 'Open'}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** /course/work, /course/work/lesson/2, /course/work/task/2, /course/work/certificate */
export function Course(p: P & { page?: string; n: number }) {
  const { course, page } = p, c = COURSES[course];
  if (page === 'certificate') return <Certificate {...p} course={course} />;
  const n = Math.min(c.modules.length, Math.max(1, p.n || 1)), last = n === c.modules.length;
  if (page === 'lesson') return <Lesson key={`${course}${n}`} {...p} module={n} course={course} />;
  if (page === 'task') return (
    <Choose key={`${course}${n}`} {...p} module={n} task={c.modules[n - 1].task}
      bonus={{
        earned: <NewBadge n={n} course={course} />,
        item: `${course}.${n}.task`, label: `${t(c.title)} · ${t('Module {n}', { n })}`, back: `/course/${course}/lesson/${n}`,
        next: last ? { to: `/course/${course}/certificate`, label: 'Get my certificate' } : { to: `/course/${course}/lesson/${n + 1}`, label: t('Next: Module {n}', { n: n + 1 }) },
      }} />
  );
  return <Overview {...p} />;
}
