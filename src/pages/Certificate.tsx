import { miraReact } from '../components/Mira';
import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { Brand, Link } from '../components/ui';
import { COURSES, MODULES, REQUIRED, courseItems, type CourseId } from '../shared/course';
import { Badge, COURSE_LOOK, CourseBadge, ReadyBadge } from '../components/Badge';
import type { PageProps } from '../main';
import { locale, t } from '../i18n';

const MAIN = { title: 'Introduction to AI', about: 'Six modules covering what AI is, how it learns, how to write prompts, everyday uses, and how to stay safe.' };

const longDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

export function Certificate({ me, setMe, course }: PageProps & { course?: CourseId }) {
  const what = course ? COURSES[course] : MAIN, steps = course ? courseItems(course) : REQUIRED;
  const finishedOn = course ? me.courses[course] : me.finishedOn, back = course ? `/course/${course}` : '/home';
  // The name exists only in this page while it is open: never sent to the server, never saved on the device.
  const [name, setName] = useState('');
  const [shown, setShown] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(0);
  const [recommend, setRecommend] = useState<boolean | null>(null);
  const [comment, setComment] = useState('');
  const [copied, setCopied] = useState(false);
  const verifyUrl = `${location.origin}/verify/${me.certificateId}${course ? `/${course}` : ''}`;

  async function sendFeedback(e: Event) {
    e.preventDefault();
    if (!rating || recommend === null) { setError('Please answer both questions.'); return; }
    setBusy(true); setError('');
    try { setMe(await api.feedback(rating, recommend, comment)); } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  // Not earned yet: show what is left to do and an example of the certificate they are working towards.
  const sample = !finishedOn, left = steps.filter((i) => !me.done.includes(i)).length;
  // the first time the earned certificate is opened in a visit, Mira celebrates
  useEffect(() => {
    if (!finishedOn) return;
    const key = `party-${course ?? 'main'}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { /* celebrate anyway */ }
    const id = setTimeout(() => miraReact('celebrate'), 1400);
    return () => clearTimeout(id);
  }, []);

  return (
    <div class="page narrow">
      <div class="top no-print" style={{ justifyContent: 'space-between' }}><Brand /><Link to={back} class="btn ghost">Back to my course</Link></div>

      {sample && (
        <div class="card no-print" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div class="col" style={{ gap: '6px', flex: '1 1 340px' }}>
            <h1 style={{ fontSize: '26px' }}>This is the certificate you are working towards</h1>
            <p class="muted">{left === 1 ? t('One step to go.') : t('{n} steps to go.', { n: left })} {t('Finish every module and it will be yours, with your own name, date and number.')}</p>
          </div>
          <Link to={back} class="btn">Back to my course</Link>
        </div>
      )}

      {!sample && !shown && (
        <form class="card no-print" onSubmit={(e) => { e.preventDefault(); setShown(name.trim()); }}>
          <label for="cn" style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: '19px' }}>Which name should appear on your certificate?</label>
          <div class="row" style={{ gap: '12px' }}>
            <input id="cn" class="field" style={{ flex: '1 1 240px' }} value={name} maxLength={60} required autocomplete="name" aria-describedby="cn-note" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
            <button class="btn" disabled={!name.trim()}>Create my certificate</button>
          </div>
          <div id="cn-note" class="privacy">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>
            <span><b>We do not keep your name.</b> It is not sent to us or saved anywhere in our systems. It is used only here, in your browser, to create this certificate, and it is gone when you leave this page. You will be asked again next time.</span>
          </div>
        </form>
      )}

      <div class={`cert2 ${sample ? 'sample' : ''}`} aria-label={sample ? t('Example certificate') : undefined}><div class="sheet">
        {sample && <span class="stamp" aria-hidden="true">{t('Example')}</span>}
        <div class="band" style={course ? { background: COURSE_LOOK[course].tint } : undefined}>
          {course
            ? <span class="tile" style={{ color: COURSE_LOOK[course].ink }}>{COURSE_LOOK[course].icon}</span>
            : <><ReadyBadge size={128} label={t('AI ready badge')} /><div><b>AI ready</b><span>All six module badges earned</span></div></>}
          <img src="/mira/mira-bust.webp" alt="" />
        </div>
        <div class="main">
          <div class="toprow">
            <span class="brand"><i />Intro to AI</span>
            {me.sponsor.name && <span class="by">Made possible by {me.sponsor.logoUrl ? <img src={me.sponsor.logoUrl} alt={me.sponsor.name} /> : <b data-keep>{me.sponsor.name}</b>}</span>}
          </div>
          <span class="kicker">Certificate of completion</span>
          <p class="small">This certifies that</p>
          <p class="who" data-keep>{sample ? t('Your name here') : shown || t('[Your name]')}</p>
          <i class="rule" />
          <p class="small">has completed the course</p>
          <p class="what">{what.title}</p>
          <p class="about">{what.about}</p>
          {course
            ? <div class="row6 three">{COURSES[course].modules.map((m, i) => <div><CourseBadge course={course} n={i + 1} size={56} /><span>{m.badge}</span></div>)}</div>
            : <div class="row6">{MODULES.map((m) => <div><Badge n={m.id} size={56} /><span>{m.badge}</span></div>)}</div>}
          <div class="foot">
            <div><span>Completed on</span><b data-keep>{finishedOn ? longDate(finishedOn) : t('The day you finish')}</b></div>
            <div><span>Certificate number</span><b data-keep>{sample ? '——' : me.certificateId}</b></div>
            <div><span>Check it is genuine at</span><b data-keep>{sample ? `${location.host}/verify/…` : verifyUrl.replace(/^https?:\/\//, '')}</b></div>
          </div>
        </div>
      </div></div>

      {!sample && <>
      <div class="row no-print" style={{ gap: '12px', alignItems: 'center' }}>
        <button class="btn" onClick={() => window.print()} disabled={!shown}>Print or save as PDF</button>
        {shown && <button class="btn ghost" onClick={() => setShown('')}>Change the name</button>}
        <span class="muted" style={{ fontSize: '14px' }}>In the print window, choose “Save as PDF” to keep a copy.</span>
      </div>

      <div class="card no-print">
        <h2 style={{ fontSize: '19px' }}>Share it</h2>
        <p class="muted" style={{ fontSize: '15px' }}>Anyone with this link can confirm that this certificate is genuine. It shows the course and the date. It does not show your name, because we do not keep it.</p>
        <div class="row" style={{ gap: '12px', alignItems: 'center' }}>
          <a class="btn" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(verifyUrl)}`} target="_blank" rel="noopener">Share on LinkedIn</a>
          <button class="btn ghost" onClick={() => navigator.clipboard.writeText(verifyUrl).then(() => setCopied(true), () => {})}>{copied ? 'Link copied' : 'Copy the link'}</button>
          <a href={verifyUrl} style={{ fontSize: '14px', overflowWrap: 'anywhere' }}>{verifyUrl}</a>
        </div>
      </div>

      {course ? null : me.feedbackGiven
        ? <p class="pill no-print" role="status" style={{ alignSelf: 'flex-start' }}>Thank you for your feedback.</p>
        : <form class="card no-print" onSubmit={sendFeedback}>
            <h2 style={{ fontSize: '19px' }}>Two quick questions</h2>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontWeight: 600, padding: 0, marginBottom: '8px' }}>How useful was the course for you?</legend>
              <div class="row" style={{ gap: '8px' }}>{[1, 2, 3, 4, 5].map((n) => <button type="button" class="chip" style={{ minWidth: '52px', textAlign: 'center' }} aria-pressed={rating === n} aria-label={t('{n} out of 5', { n })} onClick={() => setRating(n)}>{n}</button>)}<span class="muted" style={{ alignSelf: 'center', fontSize: '14px' }}>1 not useful · 5 very useful</span></div>
            </fieldset>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontWeight: 600, padding: 0, marginBottom: '8px' }}>Would you recommend it to a friend?</legend>
              <div class="row" style={{ gap: '8px' }}><button type="button" class="chip" aria-pressed={recommend === true} onClick={() => setRecommend(true)}>Yes</button><button type="button" class="chip" aria-pressed={recommend === false} onClick={() => setRecommend(false)}>No</button></div>
            </fieldset>
            <div class="col" style={{ gap: '6px' }}><label for="fc" style={{ fontWeight: 600 }}>Anything you would change? (optional)</label><textarea id="fc" class="field" style={{ minHeight: '80px' }} maxLength={500} value={comment} onInput={(e) => setComment((e.target as HTMLTextAreaElement).value)} /></div>
            {error && <p class="error" role="alert">{error}</p>}
            <button class="btn" style={{ alignSelf: 'flex-start' }} disabled={busy}>Send feedback</button>
          </form>}
      </>}
    </div>
  );
}
