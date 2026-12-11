import { useState } from 'preact/hooks';
import { api } from '../api';
import { Brand, Link } from '../components/ui';
import { COURSES, MODULES, REQUIRED, courseItems, type CourseId } from '../shared/course';
import { Badge, COURSE_LOOK, ReadyBadge } from '../components/Badge';
import type { PageProps } from '../main';
import { locale, t } from '../i18n';

const MAIN = { title: 'Introduction to AI', about: 'Six modules covering what AI is, how it learns, how to write prompts, everyday uses, and how to stay safe.' };

const longDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

export function Certificate({ me, setMe, course }: PageProps & { course?: CourseId }) {
  const what = course ? COURSES[course] : MAIN, steps = course ? courseItems(course) : REQUIRED;
  const finishedOn = course ? me.courses[course] : me.finishedOn, back = course ? `/course/${course}` : '/home';
  const [name, setName] = useState(me.name ?? '');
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

  if (!finishedOn) {
    const left = steps.filter((i) => !me.done.includes(i)).length;
    return (
      <div class="page narrow">
        <div class="top"><Brand /></div>
        <div class="card"><h1 style={{ fontSize: '26px' }}>Not quite there yet</h1>
          <p class="muted">{left === 1 ? t('One step to go.') : t('{n} steps to go.', { n: left })} {t('Finish every module and your certificate will be waiting here.')}</p>
          <Link to={back} class="btn" >Back to my course</Link></div>
      </div>
    );
  }

  async function saveName(e: Event) {
    e.preventDefault(); setBusy(true); setError('');
    try { setMe(await api.save({ name })); } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  return (
    <div class="page narrow">
      <div class="top no-print" style={{ justifyContent: 'space-between' }}><Brand /><Link to={back} class="btn ghost">Back to my course</Link></div>

      {!me.name && (
        <form class="card no-print" onSubmit={saveName}>
          <label for="cn" style={{ fontWeight: 600 }}>Which name should appear on your certificate?</label>
          <div class="row" style={{ gap: '12px' }}>
            <input id="cn" class="field" style={{ flex: '1 1 240px' }} value={name} maxLength={60} required autocomplete="name" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
            <button class="btn" disabled={busy}>Add my name</button>
          </div>
          {error && <p class="error" role="alert">{error}</p>}
        </form>
      )}

      <div class="cert2"><div class="sheet">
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
          <p class="who" data-keep>{me.name || t('[Your name]')}</p>
          <i class="rule" />
          <p class="small">has completed the course</p>
          <p class="what">{what.title}</p>
          <p class="about">{what.about}</p>
          {!course && <div class="row6">{MODULES.map((m) => <div><Badge n={m.id} size={56} /><span>{m.badge}</span></div>)}</div>}
          <div class="foot">
            <div><span>Completed on</span><b data-keep>{longDate(finishedOn)}</b></div>
            <div><span>Certificate number</span><b data-keep>{me.certificateId}</b></div>
            <div><span>Check it is genuine at</span><b data-keep>{verifyUrl.replace(/^https?:\/\//, '')}</b></div>
          </div>
        </div>
      </div></div>

      <div class="row no-print" style={{ gap: '12px', alignItems: 'center' }}>
        <button class="btn" onClick={() => window.print()}>Print or save as PDF</button>
        {me.name && <button class="btn ghost" onClick={() => setMe({ ...me, name: null })}>Change the name</button>}
        <span class="muted" style={{ fontSize: '14px' }}>In the print window, choose “Save as PDF” to keep a copy.</span>
      </div>

      <div class="card no-print">
        <h2 style={{ fontSize: '19px' }}>Share it</h2>
        <p class="muted" style={{ fontSize: '15px' }}>Anyone with this link can confirm your certificate. It shows your name, the course and the date, nothing else.</p>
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
    </div>
  );
}
