import { useState } from 'preact/hooks';
import { api } from '../api';
import { Brand, Link } from '../components/ui';
import { REQUIRED } from '../shared/course';
import type { PageProps } from '../main';

const longDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export function Certificate({ me, setMe }: PageProps) {
  const [name, setName] = useState(me.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!me.finishedOn) {
    const left = REQUIRED.filter((i) => !me.done.includes(i)).length;
    return (
      <div class="page narrow">
        <div class="top"><Brand /></div>
        <div class="card"><h1 style={{ fontSize: '26px' }}>Not quite there yet</h1>
          <p class="muted">{left} {left === 1 ? 'step' : 'steps'} to go. Finish all six modules and your certificate will be waiting here.</p>
          <Link to="/home" class="btn" >Back to my course</Link></div>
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
      <div class="top no-print" style={{ justifyContent: 'space-between' }}><Brand /><Link to="/home" class="btn ghost">Back to my course</Link></div>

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

      <div class="cert">
        <div class="row" style={{ alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
          <span class="brand"><i />Intro to AI</span>
          {me.sponsor.logoUrl ? <img src={me.sponsor.logoUrl} alt={me.sponsor.name} style={{ height: '40px' }} /> : null}
        </div>
        <span class="eyebrow" style={{ letterSpacing: '0.14em' }}>Certificate of completion</span>
        <p class="muted">This certifies that</p>
        <p class="who">{me.name || '[Your name]'}</p>
        <p class="muted">has completed the course</p>
        <p class="what">Introduction to AI</p>
        <p style={{ maxWidth: '56ch', color: '#333C52' }}>Six modules covering what AI is, how it learns, how to write prompts, everyday uses, and how to stay safe.</p>
        <div class="foot">
          <span>Completed on {longDate(me.finishedOn)}</span>
          {me.sponsor.name && <span>Made possible by {me.sponsor.name}</span>}
          <span>Certificate {me.certificateId}</span>
        </div>
      </div>

      <div class="row no-print" style={{ gap: '12px', alignItems: 'center' }}>
        <button class="btn" onClick={() => window.print()}>Print or save as PDF</button>
        {me.name && <button class="btn ghost" onClick={() => setMe({ ...me, name: null })}>Change the name</button>}
        <span class="muted" style={{ fontSize: '14px' }}>In the print window, choose “Save as PDF” to keep a copy.</span>
      </div>
    </div>
  );
}
