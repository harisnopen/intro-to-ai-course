// The first page: what the course is, and the box for the access code.
import { useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { Link } from '../components/ui';
import { lang, t } from '../i18n';
import { MiraHead, MiraStage, type MiraHandle } from '../components/Mira';
import { Badge } from '../components/Badge';
import { Faq, Feature, Footer, Head, Ic, LangToggle, MiniCert, Ticks, jump } from '../components/marketing';
import { speak, type Speaking } from '../components/speech';
import { BADGES } from '../components/Badge';
import { COURSES, COURSE_IDS, MODULES, STRENGTH, TASKS, WORLDS, helloOf, lessonOf, type Me } from '../shared/course';

const HELLO = helloOf(lang);
const LESSON = lessonOf(lang, 1);
const ROUND = (TASKS[1] as Extract<(typeof TASKS)[number], { kind: 'choose' }>).rounds.find((r) => r.ask.startsWith('A microwave'))!;
const PROMPT = WORLDS.parent;

const FAQ: [string, string][] = [
  ['Do I need to know anything about AI?', 'No. If you can send a message on a phone, you can do this course. Mira starts from the very beginning.'],
  ['Does it cost anything?', 'No. A company bought your place as a gift. We never ask for payment or a card.'],
  ['What do you know about me?', 'Very little. There is no account and we never store your name. Your code keeps your progress, and you can delete it yourself at any time.'],
  ['I lost my code. What now?', 'We do not know who you are, so we cannot look it up. If you are still signed in on another device, open the course there: your code is shown in the menu. Otherwise ask the company that gave it to you for a new one. A new code starts from the beginning.'],
  ['Can I use my phone?', 'Yes. Phone, tablet or computer, with the same code. Your progress follows you.'],
  ['I don’t have a code. Can I join?', 'Codes come from the companies that sponsor the course. If your employer or a brand you know might offer it, point them to the page for companies.'],
];

export function Landing({ onIn }: { onIn: (me: Me) => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [word, setWord] = useState(-1);
  const mira = useRef<MiraHandle>();
  const talking = useRef<Speaking>();

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true); setError('');
    try { talking.current?.stop(); onIn(await api.redeem(code)); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  function hello() {
    talking.current?.stop();
    mira.current?.setSpeaking(true);
    talking.current = speak(HELLO, { id: 'hello', onWord: (i) => { setWord(i); mira.current?.kick(0.5); }, onLevel: (v) => mira.current?.level(v) });
    talking.current.done.then(() => mira.current?.setSpeaking(false));
  }

  const words = LESSON.lines[1].split(' ');
  const said = Math.ceil(words.length * 0.55);

  return (
    <div class="lp">
      <header class="lp-hero night">
        <div class="lp-wrap">
          <nav class="lp-nav" aria-label="Page">
            <Link to="/" class="brand"><i />Intro to AI</Link>
            <div class="lp-links">
              <a class="jump" href="#inside" onClick={jump('inside')}>What’s inside</a>
              <a class="jump" href="#learn" onClick={jump('learn')}>What you’ll learn</a>
              <a class="jump" href="#faq" onClick={jump('faq')}>Questions</a>
              <LangToggle />
              <Link to="/companies" class="btn outline">For companies</Link>
            </div>
          </nav>

          <div class="lp-top">
            <div class="col lp-pitch">
              <span class="lp-gift"><i />Free for you · gifted by your sponsor</span>
              <h1>Meet AI.<br /><em>No experience needed.</em></h1>
              <p class="lede">Mira, your AI guide, walks you through what AI is, how to talk to it and how to stay safe. Six short modules, a task in each, and a certificate at the end.</p>
              <form id="code" class="lp-code" onSubmit={submit}>
                <label for="code-in">Enter your access code</label>
                <div class="row" style={{ gap: '10px' }}>
                  <input id="code-in" class="field code-input" value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)}
                    placeholder="ABCD-EFGH-JKMN" autocomplete="off" autocapitalize="characters" spellcheck={false} required aria-describedby="code-help" />
                  <button class="btn" disabled={busy}>{busy ? 'Checking' : 'Unlock my course'}{!busy && <Ic d="arrow" size={18} width={2} />}</button>
                </div>
                {error && <p class="error" role="alert">{error}</p>}
                <p id="code-help" class="muted">It is on the card or email from the company that gifted you the course. Use the same code to come back on any device. <a href="#faq" onClick={jump('faq')}>Lost your code?</a></p>
              </form>
              <Ticks items={['No account or password', 'No payment, no card', 'English and Greek']} />
            </div>

            <div class="lp-mira">
              <span class="disc" /><span class="ring" /><span class="ring far" />
              <MiraStage greet="wave" class="bare" handle={(h) => { mira.current = h; }} status="Mira, your AI guide">
                <div class="lp-float" aria-hidden="true"><Badge n={3} size={48} /><span class="col" style={{ gap: '2px' }}><small>New badge</small><b>{MODULES[2].badge}</b></span></div>
                <div class="over">
                  <div class="lp-say">
                    <button class="play" onClick={hello} aria-label="Play Mira's welcome">
                      <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path d="M2 1.5v15l13-7.5z" fill="#fff" /></svg>
                    </button>
                    <p>{word < 0 ? `“${HELLO}”` : HELLO.split(' ').map((w, i) => <span style={{ color: i <= word ? 'var(--ink)' : '#8C95A6' }}>{w} </span>)}</p>
                  </div>
                </div>
              </MiraStage>
            </div>
          </div>
        </div>
      </header>

      <div class="lp-wrap lp-body">
        <div class="lp-facts">
          {([['6', 'short modules', 'With Mira, at your own pace'], ['6', 'hands-on tasks', 'Sort, choose, fix, compare'], ['5 or 15', 'minutes a day', 'You pick the pace'], ['1', 'certificate', 'With a link anyone can check']] as const)
            .map(([n, unit, note]) => <div><p><b>{n}</b><span>{unit}</span></p><small>{note}</small></div>)}
        </div>

        <section id="inside" class="lp-sec">
          <Head eyebrow="What’s inside" title={['Not a video course.', <br />, 'A conversation.']} sub="You learn by listening, asking and trying things for real, with a guide who answers back." />
          <div class="lp-bento">
            <Feature wide icon="play" title="Mira presents every lesson" text="Follow the words as she speaks, and stop her with a question whenever you like.">
              <div class="lp-peek dark" aria-hidden="true">
                <div class="r"><MiraHead size={60} /><div class="col" style={{ gap: '6px', flex: 1 }}><small class="k">{t('Module {n}', { n: 1 })} · {LESSON.title}</small><span class="bar"><i /></span></div></div>
                <p class="line" data-keep>{words.slice(0, said).join(' ')} <span>{words.slice(said).join(' ')}</span></p>
                <div class="chips" data-keep>{LESSON.suggested.slice(0, 2).map((q) => <span>{q}</span>)}</div>
              </div>
            </Feature>
            <Feature icon="mic" title="Talk to her out loud" text="Tap the microphone and have a real conversation, in English or Greek.">
              <div class="lp-peek" aria-hidden="true">
                <span class="bubble me">Can AI help me write to my landlord?</span>
                <span class="bubble">Yes. Tell me what happened and what you want, and we will draft it together.</span>
                <div class="r"><span class="micdot"><Ic d="mic" size={26} /></span><span class="wave">{[10, 22, 34, 18, 40, 26, 14, 30, 44, 20, 12, 28, 36, 16, 8].map((h) => <i style={{ height: `${h}px` }} />)}</span></div>
              </div>
            </Feature>
            <Feature icon="hand" title="Learn by doing" text="Every module ends with a small task, and you get feedback on the spot.">
              <div class="lp-peek" aria-hidden="true">
                <small class="k">Task · AI or not?</small>
                <b class="ask">{ROUND.ask}</b>
                <div class="pair">{ROUND.options.map((o, i) => <span class={i === ROUND.good ? 'good' : ''}>{i === ROUND.good && <Ic d="tick" size={16} width={2.4} />}{o}</span>)}</div>
                <span class="why">{ROUND.why}</span>
              </div>
            </Feature>
            <Feature wide icon="spark" title="A safe playground" text="Write real prompts to a real AI and watch the answer improve as you add detail.">
              <div class="lp-peek" aria-hidden="true">
                <div class="r between"><small class="k">Your prompt</small><span class="strength"><span class="dots">{[0, 1, 2, 3, 4].map((i) => <i class={i < 3 ? 'on' : ''} />)}</span>{STRENGTH[2]}</span></div>
                <div class="prompt"><b>{PROMPT.base}</b><span class="part">{PROMPT.parts[0]}</span><span class="part">{PROMPT.parts[1]}</span></div>
                <div class="chips light"><span>+ {t(PROMPT.parts[2])}</span><span>+ {t(PROMPT.parts[3])}</span></div>
              </div>
            </Feature>
          </div>
        </section>

        <section id="learn" class="lp-sec">
          <Head eyebrow="What you’ll learn" title="Six modules. A badge for each." sub="Start from zero and finish able to use AI for real things, and to spot when it is wrong." />
          <div class="lp-mods">
            {MODULES.map((m, i) => (
              <div class="lp-mod">
                <Badge n={m.id} size={84} />
                <div class="col" style={{ gap: '5px' }}>
                  <small class="k">{t('Module {n}', { n: m.id })}</small>
                  <h3>{m.title}</h3>
                  <span class="muted">{m.meta}</span>
                  <b class="bn" style={{ color: BADGES[i].ink }}>{t('Badge: {name}', { name: t(m.badge) })}</b>
                </div>
              </div>
            ))}
          </div>
          <div class="lp-more"><span>Then keep going with short courses, if your sponsor includes them:</span>{COURSE_IDS.map((id) => <b>{COURSES[id].title}</b>)}</div>
        </section>

        <section class="lp-band night">
          <div class="col" style={{ gap: '24px', flex: '1 1 400px' }}>
            <Head eyebrow="At the end" title="A certificate worth showing" />
            <Ticks items={['It carries a number and a link, so anyone can check it is genuine.', 'You type your name when you print it. We never store it.', 'Save it as a PDF, print it or share the link.']} />
          </div>
          <div class="lp-certbox"><MiniCert /></div>
        </section>

        <section class="lp-sec">
          <Head eyebrow="How it works" title="From code to first lesson in a minute" />
          <ol class="lp-steps">
            {[['Enter your code', 'One code unlocks everything. Use the same code to come back on any device.'],
              ['Make it yours', 'Tell Mira what your days look like and how much time you have. Her examples and pace follow.'],
              ['Learn a little each day', 'A short lesson, a task, a badge. Mira reminds you, if you want her to.']]
              .map(([h, p], i) => <li><div class="n"><b data-keep>{i + 1}</b><i /></div><h3>{h}</h3><p class="muted">{p}</p></li>)}
          </ol>
        </section>

        <section id="faq" class="lp-sec">
          <Head eyebrow="Questions" title="Good to know before you start" />
          <Faq items={FAQ} />
        </section>

        <section class="lp-cta">
          <div class="r"><MiraHead size={96} /><div class="col" style={{ gap: '8px' }}><h2>Got your code? Mira is ready.</h2><p>Your first lesson takes about five minutes.</p></div></div>
          <a class="btn light" href="#code" onClick={jump('code')}>Enter my code<Ic d="arrow" size={18} width={2} /></a>
        </section>

        <section class="card lp-company">
          <div class="col" style={{ flex: '1 1 420px', gap: '6px' }}>
            <h2>Are you a company? Gift AI skills to your customers.</h2>
            <p class="muted">Hand out access codes as part of your social responsibility programme and see how many people finished.</p>
          </div>
          <Link to="/companies" class="btn dark">See how it works</Link>
        </section>

        <Footer />
      </div>
    </div>
  );
}
