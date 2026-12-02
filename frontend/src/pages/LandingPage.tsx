import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Activity, ArrowRight, BedDouble, Lock, RotateCw, Search, User } from 'lucide-react';
import { TriageBadge } from '../components/common/TriageBadge';
import { StatusBadge } from '../components/common/StatusBadge';
import { useAuth } from '../auth/AuthContext';
import { SEEDED_ACCOUNTS } from '../auth/authService';
import { useActStep, useScrollCraft } from '../landing/useScrollCraft';
import {
  ARRIVAL,
  CRITICAL,
  JOURNEY,
  PAST_VISITS,
  REGISTRY,
  WAITING,
  bstPath,
  buildBst,
  buildHashTable,
  buildHeap,
  hashOf,
  HASH_SIZE,
  heapLess,
  inOrder,
  layoutBst,
  siftUpFrames,
} from '../landing/wardData';
import '../landing/landing.css';

const TABS = [
  { id: 'board', label: 'Board' },
  { id: 'intake', label: 'Intake' },
  { id: 'registry', label: 'Registry' },
  { id: 'queue', label: 'Queue' },
  { id: 'record', label: 'Record' },
  { id: 'signin', label: 'Sign in' },
];

const BAYS = 12;

/* ------------------------------------------------------------ helpers -- */
function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(t);
  }, []);
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function useActiveTab(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const mid = window.innerHeight * 0.4;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= mid) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return active;
}

const jumpTo = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: reduce ? 'auto' : 'smooth' });
};

/* ---------------------------------------------------------- the page -- */
const LandingPage: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const intakeRef = useRef<HTMLElement>(null);
  const queueRef = useRef<HTMLElement>(null);
  const { ready } = useScrollCraft(rootRef);
  const clock = useClock();
  const activeTab = useActiveTab(TABS.map((t) => t.id));

  return (
    <div ref={rootRef} className={`sx-root ${ready ? 'is-ready' : ''}`} data-theme="dark">
      <div className="sc-grain" aria-hidden="true" />

      <header className="sx-bar">
        <a href="#board" className="sx-bar__mark" onClick={(e) => { e.preventDefault(); jumpTo('board'); }}>
          <span className="sx-bar__glyph" aria-hidden="true"><Activity size={15} strokeWidth={2.2} /></span>
          <span>SmartER</span>
          <span className="sx-bar__ward">Ward 3 console</span>
        </a>
        <nav className="sx-tabs" aria-label="Sections">
          {TABS.map((t) => (
            <a
              key={t.id}
              href={`#${t.id}`}
              className={`sx-tab ${activeTab === t.id ? 'is-active' : ''} ${t.id === 'signin' ? 'sx-tab--signin' : ''}`}
              aria-current={activeTab === t.id ? 'true' : undefined}
              onClick={(e) => { e.preventDefault(); jumpTo(t.id); }}
            >
              {t.label}
            </a>
          ))}
        </nav>
        <div className="sx-bar__status">
          <span className="sx-live" aria-hidden="true" />
          <span className="sx-mono">{clock}</span>
          <span className="sx-bar__demo">Demo ward · sample data</span>
        </div>
      </header>

      <main>
        <BoardAct />
        <IntakeAct actRef={intakeRef} />
        <RegistryAct />
        <QueueAct actRef={queueRef} />
        <RecordAct />
        <SignInAct />
      </main>
    </div>
  );
};

/* ----------------------------------------------------- 1. the board -- */
const BoardAct: React.FC = () => {
  const [critical, setCritical] = useState(false);
  const [occupied, setOccupied] = useState(8);

  const queue = useMemo(() => {
    const base = WAITING.slice(0, 4);
    const list = critical ? [...base, CRITICAL] : base;
    return [...list].sort((a, b) => (heapLess(a, b) ? -1 : 1));
  }, [critical]);

  return (
    <section id="board" className="sx-board" data-sc-act="flow">
      <div className="sx-wrap sx-board__grid">
        <div className="sx-board__copy sc-stack" data-sc-in data-sc-stagger="70">
          <p className="sx-label">Emergency triage console</p>
          <h1 className="sx-h1">Every second, in the right order.</h1>
          <p className="sx-lede">
            SmartER runs an emergency room on a min-heap, a hash table, a binary search tree and linked lists. Scroll to operate it.
          </p>
          <div className="sx-actions">
            <a href="#signin" className="sx-btn sx-btn--primary" onClick={(e) => { e.preventDefault(); jumpTo('signin'); }}>
              Sign in <ArrowRight size={15} />
            </a>
            <a href="#queue" className="sx-btn sx-btn--ghost" onClick={(e) => { e.preventDefault(); jumpTo('queue'); }}>
              Watch a critical arrival
            </a>
          </div>
        </div>

        {/* The surface, in four planes that move at different rates. */}
        <div className="sx-depth" aria-label="Live ward board, sample data">
          <div className="sx-plane sx-plane--floor" data-sc-parallax="-1.6" aria-hidden="true">
            <FloorPlan occupied={occupied} critical={critical} />
          </div>

          <div className="sx-plane sx-plane--queue" data-sc-parallax="-0.7">
            <div className="sx-panel" data-sc-tilt="4">
              <div className="sx-panel__head">
                <div>
                  <p className="sx-panel__title">Waiting queue</p>
                  <p className="sx-panel__meta">min-heap · ordered by acuity, then arrival</p>
                </div>
                <button type="button" className="sx-chip-btn" onClick={() => setCritical((v) => !v)} aria-pressed={critical}>
                  <RotateCw size={12} />
                  {critical ? 'Reset' : 'Simulate critical'}
                </button>
              </div>
              <ol className="sx-queue">
                {queue.map((q, i) => (
                  <li key={q.id} className={`sx-queue__row ${q.id === CRITICAL.id ? 'is-critical' : ''}`}>
                    <span className="sx-mono sx-queue__rank">{i + 1}</span>
                    <span className="sx-queue__name">{q.name}</span>
                    <span className="sx-queue__complaint">{q.complaint}</span>
                    <TriageBadge level={q.triage} size="sm" />
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="sx-plane sx-plane--beds" data-sc-parallax="0.5">
            <div className="sx-panel sx-panel--small">
              <div className="sx-panel__head">
                <p className="sx-panel__title"><BedDouble size={14} /> Bays occupied</p>
                <div className="sx-stepper">
                  <button type="button" onClick={() => setOccupied((b) => Math.max(0, b - 1))} aria-label="Discharge one bay">−</button>
                  <button type="button" onClick={() => setOccupied((b) => Math.min(BAYS, b + 1))} aria-label="Admit to one bay">+</button>
                </div>
              </div>
              <p className="sx-beds__num sx-mono">{occupied}<span> / {BAYS}</span></p>
              <div className="sx-meter" aria-hidden="true">
                <span style={{ transform: `scaleX(${occupied / BAYS})` }} className={occupied / BAYS > 0.8 ? 'is-hot' : ''} />
              </div>
            </div>
          </div>

          <div className="sx-plane sx-plane--arrival" data-sc-parallax="1.1">
            <div className={`sx-toast ${critical ? 'is-on' : ''}`} role="status">
              <span className="sx-toast__dot" aria-hidden="true" />
              <div>
                <p className="sx-toast__title">{critical ? 'Critical arrival, moved to the front' : 'Ambulance inbound, ETA 4 min'}</p>
                <p className="sx-toast__meta sx-mono">{critical ? `${CRITICAL.name} · L1 · arrival #${CRITICAL.seq}` : 'Unit 7 · chest pain · 25F'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const FloorPlan: React.FC<{ occupied: number; critical: boolean }> = ({ occupied, critical }) => (
  <svg viewBox="0 0 520 400" className="sx-floor" role="presentation">
    <defs>
      <pattern id="sx-grid" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M20 0H0V20" fill="none" stroke="currentColor" strokeOpacity="0.07" />
      </pattern>
    </defs>
    <rect width="520" height="400" fill="url(#sx-grid)" />
    <rect x="10" y="10" width="500" height="380" rx="6" fill="none" stroke="currentColor" strokeOpacity="0.22" />
    <path d="M10 150H200M200 10V390M200 270H510" stroke="currentColor" strokeOpacity="0.18" fill="none" />
    <text x="24" y="36" className="sx-floor__label">Triage</text>
    <text x="24" y="176" className="sx-floor__label">Waiting</text>
    <text x="216" y="36" className="sx-floor__label">Treatment bays</text>
    <text x="216" y="296" className="sx-floor__label">Resus</text>
    {Array.from({ length: BAYS }).map((_, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = 220 + col * 72;
      const y = 52 + row * 70;
      const on = i < occupied;
      return (
        <g key={i}>
          <rect x={x} y={y} width="60" height="54" rx="4" fill="currentColor" fillOpacity={on ? 0.08 : 0.02} stroke="currentColor" strokeOpacity={on ? 0.34 : 0.14} />
          <text x={x + 8} y={y + 18} className="sx-floor__bay">{String(i + 1).padStart(2, '0')}</text>
          {on && <circle cx={x + 46} cy={y + 14} r="3.5" className="sx-floor__occ" />}
        </g>
      );
    })}
    <rect x="220" y="306" width="276" height="70" rx="4" fill="currentColor" fillOpacity={critical ? 0.1 : 0.03} stroke={critical ? 'var(--sx-accent)' : 'currentColor'} strokeOpacity={critical ? 0.9 : 0.16} />
    {[0, 1, 2, 3, 4].map((i) => (
      <circle key={i} cx={40 + (i % 3) * 52} cy={210 + Math.floor(i / 3) * 52} r="9" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.3" />
    ))}
  </svg>
);

/* --------------------------------------------------- 2. intake (pin) -- */
const INTAKE_STOPS = [0.14, 0.28, 0.42, 0.55, 0.68, 0.8];

const IntakeAct: React.FC<{ actRef: React.RefObject<HTMLElement> }> = ({ actRef }) => {
  const step = useActStep(actRef, INTAKE_STOPS);
  const table = useMemo(() => buildHashTable(REGISTRY), []);
  const tree = useMemo(() => buildBst(REGISTRY.map((p) => p.id)), []);
  const path = useMemo(() => bstPath(tree, ARRIVAL.id), [tree]);
  // Lay the tree out with the new key already in place, so existing nodes
  // never shift when it lands.
  const after = useMemo(() => layoutBst(buildBst([...REGISTRY.map((p) => p.id), ARRIVAL.id])), []);
  const slot = hashOf(ARRIVAL.id);

  const hashed = step >= 1;
  const chained = step >= 2;
  const compared = Math.max(0, Math.min(path.length, step - 2)); // steps 3..5 walk the path
  const inserted = step >= 6;
  const pathKeys = path.slice(0, compared).map((p) => p.key);
  const walked = inserted ? [...pathKeys, ARRIVAL.id] : pathKeys;
  const litEdge = (parent: number, child: number) => {
    const i = walked.indexOf(parent);
    return i !== -1 && walked[i + 1] === child;
  };
  const maxDepth = Math.max(...after.map((n) => n.depth));

  const status = !hashed
    ? 'Unregistered · waiting at the desk'
    : !chained
      ? `hash(${ARRIVAL.id}) = ${ARRIVAL.id} mod ${HASH_SIZE} = ${slot}`
      : compared === 0
        ? `slot ${slot} is taken: chained behind ${table[slot][0]} (length ${table[slot].length + 1})`
        : !inserted
          ? `BST: ${ARRIVAL.id} vs ${path[compared - 1].key}, go ${path[compared - 1].dir}`
          : `Registered. Lookup in O(1), sorted view in O(log n).`;

  return (
    <section id="intake" ref={actRef} className="sx-intake" data-sc-act="pin" data-sc-span="3">
      <div data-sc-stage className="sx-stage">
        <div className="sx-wrap sx-intake__grid">
          <div className="sx-intake__form sx-panel">
            <div className="sx-panel__head">
              <div>
                <p className="sx-panel__title">Intake</p>
                <p className="sx-panel__meta">Front desk · arrival #14 · 02:47</p>
              </div>
              <span className={`sx-pill ${inserted ? 'is-ok' : ''}`}>{inserted ? 'Registered' : 'New'}</span>
            </div>
            <dl className="sx-fields">
              <div><dt>Patient ID</dt><dd className="sx-mono">{ARRIVAL.id}</dd></div>
              <div><dt>Name</dt><dd>{ARRIVAL.name}</dd></div>
              <div><dt>Age</dt><dd className="sx-mono">{ARRIVAL.age}</dd></div>
              <div><dt>Blood</dt><dd className="sx-mono">{ARRIVAL.blood}</dd></div>
              <div><dt>City</dt><dd>{ARRIVAL.city}</dd></div>
            </dl>
            <p className="sx-statusline sx-mono" aria-live="polite">{status}</p>
            <div className="sx-intake__notes">
              <p className="sx-note" data-sc-cue="0 0.36 0">Every arrival is registered twice: once for speed, once for order.</p>
              <p className="sx-note" data-sc-cue="0.3 0.62">The hash table answers “who is 1002?” in one step, whatever the ward size.</p>
              <p className="sx-note" data-sc-cue="0.56 1">The BST keeps the registry sorted by ID, so a full list never needs a re-sort.</p>
            </div>
          </div>

          <div className="sx-intake__structs">
            <div className="sx-panel">
              <p className="sx-panel__title">Hash table <span className="sx-panel__meta">size {HASH_SIZE}, separate chaining</span></p>
              <ol className="sx-hash">
                {table.map((chain, i) => {
                  const isSlot = hashed && i === slot;
                  const items = chained && i === slot ? [...chain, ARRIVAL.id] : chain;
                  return (
                    <li key={i} className={`sx-hash__row ${isSlot ? 'is-target' : ''}`}>
                      <span className="sx-mono sx-hash__idx">{i}</span>
                      <span className="sx-hash__chain">
                        {items.length === 0 && <span className="sx-hash__nil sx-mono">null</span>}
                        {items.map((id) => (
                          <span key={id} className={`sx-node sx-mono ${id === ARRIVAL.id ? 'is-new' : ''}`}>{id}</span>
                        ))}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="sx-panel">
              <p className="sx-panel__title">Binary search tree <span className="sx-panel__meta">keyed by patient ID</span></p>
              <div className="sx-bst" style={{ ['--depth' as string]: maxDepth + 1 }}>
                <svg className="sx-bst__edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {after.map((n) => {
                    if (n.parent === null) return null;
                    if (n.key === ARRIVAL.id && !inserted) return null;
                    const p = after.find((m) => m.key === n.parent)!;
                    const y = (d: number) => ((d + 0.5) / (maxDepth + 1)) * 100;
                    return <line key={n.key} x1={p.x * 100} y1={y(p.depth)} x2={n.x * 100} y2={y(n.depth)} className={litEdge(p.key, n.key) ? 'is-lit' : ''} />;
                  })}
                </svg>
                {after.map((n) => {
                  if (n.key === ARRIVAL.id && !inserted) return null;
                  const onPath = pathKeys.includes(n.key);
                  const current = !inserted && compared > 0 && path[compared - 1].key === n.key;
                  return (
                    <span
                      key={n.key}
                      className={`sx-bst__node sx-mono ${onPath ? 'is-path' : ''} ${current ? 'is-current' : ''} ${n.key === ARRIVAL.id ? 'is-new' : ''}`}
                      style={{ left: `${n.x * 100}%`, top: `${((n.depth + 0.5) / (maxDepth + 1)) * 100}%` }}
                    >
                      {n.key}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ------------------------------------------------- 3. registry (flow) -- */
const RegistryAct: React.FC = () => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<number>(ARRIVAL.id);
  const patients = useMemo(() => {
    const all = [...REGISTRY, ARRIVAL];
    const order = inOrder(buildBst(all.map((p) => p.id)));
    return order.map((id) => all.find((p) => p.id === id)!);
  }, []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) => String(p.id).includes(q) || p.name.toLowerCase().includes(q) || p.blood.toLowerCase() === q || p.city.toLowerCase().includes(q)
    );
  }, [patients, query]);
  const person = patients.find((p) => p.id === selected)!;
  const visits = PAST_VISITS[selected] ?? [];

  return (
    <section id="registry" className="sx-registry" data-sc-act="flow">
      <div className="sx-wrap sx-registry__grid">
        <div className="sx-registry__help sc-stack" data-sc-in data-sc-stagger="60">
          <h2 className="sx-h2">Find anyone in the ward.</h2>
          <p className="sx-body">
            Search the registry the way the desk does. The list you see is an in-order walk of the BST, so it is already sorted by ID. Pick a patient to open their visit history.
          </p>
          <p className="sx-hint sx-mono">Try 1002, Priya, O+ or Harbour</p>
        </div>

        <div className="sx-registry__surface" data-sc-in>
          <div className="sx-panel">
            <label className="sx-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ID, name, blood group or city"
                aria-label="Search the demo registry"
              />
            </label>
            <ul className="sx-reglist">
              {filtered.map((p) => (
                <li key={p.id}>
                  <button type="button" className={`sx-reglist__row ${selected === p.id ? 'is-selected' : ''}`} onClick={() => setSelected(p.id)} aria-pressed={selected === p.id}>
                    <span className="sx-mono sx-reglist__id">{p.id}</span>
                    <span className="sx-reglist__name">{p.name}</span>
                    <span className="sx-mono sx-reglist__meta">{p.age}y · {p.blood}</span>
                  </button>
                </li>
              ))}
              {filtered.length === 0 && <li className="sx-empty">No node in the BST matches “{query}”.</li>}
            </ul>
          </div>

          <div className="sx-panel sx-visits">
            <p className="sx-panel__title">{person.name} <span className="sx-panel__meta sx-mono">#{person.id}</span></p>
            <p className="sx-panel__meta">{person.city} · {person.blood} · head of list first</p>
            {visits.length === 0 ? (
              <p className="sx-empty">No earlier visits. The list head is null.</p>
            ) : (
              <ol className="sx-visits__list">
                {visits.map((v) => (
                  <li key={v.visitId}>
                    <div>
                      <p className="sx-visits__what">{v.complaint}</p>
                      <p className="sx-mono sx-visits__when">{v.visitId} · {v.when}</p>
                    </div>
                    <div className="sx-visits__tags">
                      <TriageBadge level={v.triage} size="sm" />
                      <StatusBadge status={v.status} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ---------------------------------------- 4. queue: the peak (pin) -- */
const QueueAct: React.FC<{ actRef: React.RefObject<HTMLElement> }> = ({ actRef }) => {
  const start = useMemo(() => buildHeap(WAITING), []);
  const frames = useMemo(() => siftUpFrames(start, CRITICAL), [start]);
  // Spread the frames over the pinned travel, leaving room to settle at the end.
  const stops = useMemo(() => frames.slice(1).map((_, i) => 0.1 + (i * 0.74) / (frames.length - 2)), [frames]);
  const step = useActStep(actRef, stops);
  const frame = frames[Math.min(step, frames.length - 1)];
  const size = frames[frames.length - 1].heap.length;
  const levels = Math.floor(Math.log2(size)) + 1;

  const pos = (i: number) => {
    const level = Math.floor(Math.log2(i + 1));
    const inLevel = i - (2 ** level - 1);
    // Inset by 8% each side so the widest row never touches the frame.
    return { x: 8 + ((inLevel + 0.5) / 2 ** level) * 84, y: ((level + 0.5) / levels) * 100 };
  };

  return (
    <section id="queue" ref={actRef} className="sx-queue-act" data-sc-act="pin" data-sc-span="4.2">
      <div data-sc-stage className="sx-stage">
        <div className="sx-wrap sx-heap__grid">
          <div className="sx-heap__side">
            <h2 className="sx-h2">The sickest patient climbs to the top.</h2>
            <p className="sx-body">Each turn of the wheel is one real step of the heap’s sift-up. The ledger below is the comparison the C++ engine makes.</p>
            <ol className="sx-ledger sx-mono" aria-live="polite">
              {frames.slice(0, step + 1).map((f, i) => (
                <li key={i} className={`${i === step ? 'is-now' : ''} is-${f.kind}`}>
                  <span className="sx-ledger__n">{String(i).padStart(2, '0')}</span>
                  {f.line}
                </li>
              ))}
            </ol>
          </div>

          <div className="sx-heap">
            <div className="sx-heap__tree">
              <svg className="sx-heap__edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                {Array.from({ length: size }).map((_, i) => {
                  if (i === 0) return null;
                  if (i >= frame.heap.length) return null;
                  const a = pos(i);
                  const b = pos((i - 1) >> 1);
                  const hot = frame.compare !== null && frame.focus === i && frame.compare === (i - 1) >> 1;
                  return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={hot ? 'is-hot' : ''} />;
                })}
              </svg>
              {frame.heap.map((e, i) => {
                const p = pos(i);
                const isFocus = frame.focus === i;
                const isCmp = frame.compare === i;
                return (
                  <div
                    key={e.id}
                    className={`sx-hnode ${e.id === CRITICAL.id ? 'is-critical' : ''} ${isFocus ? 'is-focus' : ''} ${isCmp ? 'is-compare' : ''}`}
                    style={{ ['--x' as string]: p.x / 100, ['--y' as string]: p.y / 100 }}
                  >
                    <span className={`sx-hnode__lvl l${e.triage}`}>L{e.triage}</span>
                    <span className="sx-hnode__name">{e.name.split(' ')[0]}</span>
                    <span className="sx-hnode__seq sx-mono">#{e.seq}</span>
                  </div>
                );
              })}
            </div>

            <ol className="sx-array" aria-label="Heap as an array">
              {Array.from({ length: size }).map((_, i) => {
                const e = frame.heap[i];
                return (
                  <li key={i} className={`${frame.focus === i ? 'is-focus' : ''} ${frame.compare === i ? 'is-compare' : ''} ${!e ? 'is-empty' : ''}`}>
                    <span className="sx-array__i sx-mono">{i}</span>
                    <span className="sx-array__v sx-mono">{e ? `${e.triage}·${e.seq}` : '·'}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
};

/* --------------------------------------------- 5. record: the rail (pan) -- */
const RecordAct: React.FC = () => (
  <section id="record" className="sx-record" data-sc-act="pan" data-sc-span="4.6">
    <div data-sc-stage className="sx-stage sx-record__stage">
      <div className="sx-rail" data-sc-pan="0.04">
        <div className="sx-rail__lead">
          <h2 className="sx-h2">From doorway to discharge, one node at a time.</h2>
          <p className="sx-body">Priya’s visit, as the singly linked list that stores it. New events append to the tail. Nothing is rewritten.</p>
        </div>
        {JOURNEY.map((j, i) => (
          <React.Fragment key={j.title}>
            <article className="sx-lnode">
              <header className="sx-lnode__head">
                <span className="sx-mono sx-lnode__time">{j.time}</span>
                <span className="sx-lnode__badge sx-mono">{j.badge}</span>
              </header>
              <h3 className="sx-lnode__title">{j.title}</h3>
              <p className="sx-lnode__text">{j.sentence}</p>
              <footer className="sx-lnode__foot">
                <TriageBadge level={j.triage} size="sm" />
                <StatusBadge status={j.status} />
              </footer>
            </article>
            <span className={`sx-ptr sx-mono ${i === JOURNEY.length - 1 ? 'is-null' : ''}`} aria-hidden="true">
              {i === JOURNEY.length - 1 ? 'next → null' : 'next →'}
            </span>
          </React.Fragment>
        ))}
        <div className="sx-rail__end">
          <p className="sx-body">Six nodes, one visit. The next time Priya comes in, a new visit joins the head of her history.</p>
        </div>
      </div>
    </div>
  </section>
);

/* ----------------------------------------------- 6. the close: an input -- */
const SignInAct: React.FC = () => {
  const { isAuthenticated, user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (u: string, p: string) => {
    setError(null);
    setBusy(true);
    try {
      await login(u, p);
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="signin" className="sx-close" data-sc-act="flow">
      <div className="sx-wrap sx-close__grid">
        <div className="sx-close__copy sc-stack" data-sc-in data-sc-stagger="60">
          <h2 className="sx-h2">Calm under pressure. Built for the night shift.</h2>
          <p className="sx-body">The live console runs the same structures on the C++17 engine, with records kept in SQLite. Sign in to take the desk.</p>
        </div>

        <div className="sx-close__console" data-sc-reveal="up" data-sc-reveal-at="0.12 0.42">
          {isAuthenticated ? (
            <div className="sx-panel sx-login">
              <p className="sx-panel__title">Signed in as {user?.name}</p>
              <p className="sx-panel__meta">{user?.role}</p>
              <Link to="/dashboard" className="sx-btn sx-btn--primary sx-login__submit">
                Open dashboard <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <form
              className="sx-panel sx-login"
              onSubmit={(e) => {
                e.preventDefault();
                submit(username, password);
              }}
            >
              <p className="sx-prompt sx-mono" aria-hidden="true">smarter@ward3 ~ $ sign-in</p>
              <label className="sx-field">
                <span>Username</span>
                <span className="sx-field__box">
                  <User size={14} aria-hidden="true" />
                  <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" placeholder="nurse" required />
                </span>
              </label>
              <label className="sx-field">
                <span>Password</span>
                <span className="sx-field__box">
                  <Lock size={14} aria-hidden="true" />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="demo" required />
                </span>
              </label>
              {error && <p className="sx-error" role="alert">{error}</p>}
              <button type="submit" className="sx-btn sx-btn--primary sx-login__submit" disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} />
              </button>
              <div className="sx-demo">
                <p className="sx-panel__meta">Demo accounts, password “demo”</p>
                <div className="sx-demo__list">
                  {SEEDED_ACCOUNTS.filter((a, i, all) => !a.disabled && all.findIndex((b) => b.role === a.role) === i).map((a) => (
                    <button key={a.id} type="button" className="sx-chip-btn" onClick={() => submit(a.username, 'demo')} disabled={busy}>
                      {a.role}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      <footer className="sx-wrap sx-foot">
        <p><strong>SmartER</strong> · emergency triage and patient registry · C++17, SQLite</p>
        <nav className="sx-foot__links" aria-label="Console pages">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/dashboard/queue">Emergency queue</Link>
          <Link to="/patients">Patient registry</Link>
          <Link to="/visits">Visit history</Link>
          <Link to="/settings">Preferences</Link>
        </nav>
      </footer>
    </section>
  );
};

export default LandingPage;
