// Privacy policy, terms and cookie notice. The words are in shared/legal.ts.
import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { Brand, LangSwitch, LegalLinks, Link } from '../components/ui';
import { lang, locale } from '../i18n';
import { LEGAL, LEGAL_UPDATED, type LegalPage } from '../shared/legal';

export function Legal({ page }: { page: LegalPage }) {
  const doc = LEGAL[lang][page];
  const [who, setWho] = useState<{ legalName: string | null; legalAddress: string | null; privacyEmail: string | null }>({ legalName: null, legalAddress: null, privacyEmail: null });
  useEffect(() => { api.contact().then(setWho).catch(() => {}); window.scrollTo(0, 0); }, [page]);
  // anything not set yet shows as a visible gap, never as a made-up company
  const fill = (text: string) => text
    .replace('{legalName}', who.legalName ?? '[COMPANY NAME]')
    .replace('{legalAddress}', who.legalAddress ?? '[COMPANY ADDRESS]')
    .replace('{privacyEmail}', who.privacyEmail ?? '[CONTACT EMAIL]');
  return (
    <div class="page narrow" data-keep>
      <div class="top" style={{ justifyContent: 'space-between' }}><Brand /><div class="row" style={{ gap: '16px', alignItems: 'center' }}><LangSwitch /><Link to="/" class="btn ghost">{lang === 'el' ? 'Στο πρόγραμμα' : 'To the course'}</Link></div></div>
      <div class="card legal">
        <h1>{doc.title}</h1>
        <p class="lede">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section>
            <h2>{s.h}</h2>
            {s.p.length === 1 ? <p>{fill(s.p[0])}</p> : <ul>{s.p.map((line) => <li>{fill(line)}</li>)}</ul>}
          </section>
        ))}
        <p class="muted" style={{ fontSize: '14px' }}>{lang === 'el' ? 'Τελευταία ενημέρωση' : 'Last updated'}: {new Date(LEGAL_UPDATED + 'T12:00:00Z').toLocaleDateString(locale ?? 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>
      <LegalLinks />
    </div>
  );
}
