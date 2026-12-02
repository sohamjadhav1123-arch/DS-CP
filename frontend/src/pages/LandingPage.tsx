import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  HeartPulse,
  ArrowRight,
  ArrowDown,
  Layers,
  Search,
  History,
  BedDouble,
  RotateCw,
  CheckCircle2,
} from 'lucide-react';
import { TriageBadge } from '../components/common/TriageBadge';
import { StatusBadge } from '../components/common/StatusBadge';
import { RingCursor } from '../landing/RingCursor';
import { sampleWalkthroughRoute, scrollStore, resetScrollStore, shouldUseStaticMode } from '../landing/scrollStore';
import { useAuth } from '../auth/AuthContext';
import '../landing/landing.css';

const HospitalSceneCanvas = React.lazy(() => import('../landing/scene/HospitalSceneCanvas'));

gsap.registerPlugin(ScrollTrigger);

interface DemoQueueItem {
  id: string;
  name: string;
  triage: number;
  seq: number;
}

const INITIAL_QUEUE: DemoQueueItem[] = [
  { id: '1004', name: 'Vishal Patel', triage: 3, seq: 11 },
  { id: '1008', name: 'Meera Raman', triage: 2, seq: 12 },
  { id: '1003', name: 'Darsh Jaiswal', triage: 4, seq: 13 },
];

const DEMO_PATIENTS = [
  { id: '1001', name: 'Rahul Sharma', age: 30, blood: 'A+', city: 'Metro City' },
  { id: '1002', name: 'Priya Patel', age: 25, blood: 'B+', city: 'Metro City' },
  { id: '1003', name: 'Darsh Jaiswal', age: 28, blood: 'O+', city: 'Suburbs' },
  { id: '1004', name: 'Vishal Patel', age: 19, blood: 'AB+', city: 'Metro City' },
];

const DEMO_VISITS = [
  { visitId: 'VIS-101-1002-6', time: '04:27 PM', triage: 1, complaint: 'Acute chest pain', status: 'In Treatment' },
  { visitId: 'VIS-101-1002-2', time: '10:00 AM', triage: 2, complaint: 'Tachycardia workup', status: 'Admitted' },
  { visitId: 'VIS-101-1002-1', time: 'Yesterday', triage: 4, complaint: 'Follow-up ECG', status: 'Discharged' },
];

const WALKTHROUGH_STEPS = [
  {
    num: '01',
    title: 'Arrives',
    sentence: 'The patient enters the emergency suite; arrival sequence and timestamp are locked immediately.',
    badge: 'Arrival Seq #14',
    triage: 2,
    status: 'Waiting',
  },
  {
    num: '02',
    title: 'Registered',
    sentence: 'Demographics index into the custom Hash Table for O(1) lookup and the BST for sorted access.',
    badge: 'Hash Slot #42',
    triage: 2,
    status: 'Waiting',
  },
  {
    num: '03',
    title: 'Triaged',
    sentence: 'A clinician assigns clinical acuity from Level 1 (Critical) to Level 5 (Non-Urgent).',
    badge: 'Triage Level 2',
    triage: 2,
    status: 'Waiting',
  },
  {
    num: '04',
    title: 'Queued',
    sentence: 'The Min-Heap positions the patient ahead of lower-acuity cases while preserving FIFO fairness.',
    badge: 'Heap Rank #1',
    triage: 1,
    status: 'Waiting',
  },
  {
    num: '05',
    title: 'Seen',
    sentence: 'Extracting the heap root routes the highest-priority patient directly to an available bay.',
    badge: 'Bay 04 Assigned',
    triage: 1,
    status: 'In Treatment',
  },
  {
    num: '06',
    title: 'Discharged',
    sentence: 'Clinical outcome and diagnosis append permanently to the patient’s Singly Linked List.',
    badge: 'Linked List Saved',
    triage: 1,
    status: 'Discharged',
  },
];

const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const rootRef = useRef<HTMLDivElement>(null);
  const walkthroughStageRef = useRef<HTMLDivElement>(null);
  const walkTriggerRef = useRef<ScrollTrigger | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const isStatic = useMemo(() => shouldUseStaticMode(), []);
  const [sceneDisabledByError, setSceneDisabledByError] = useState(false);

  // Demo interactive states for Features
  const [criticalArrived, setCriticalArrived] = useState(false);
  const [bstQuery, setBstQuery] = useState('');
  const [selectedVisitIdx, setSelectedVisitIdx] = useState(0);
  const [occupiedBeds, setOccupiedBeds] = useState(28);
  const [activeWalkStep, setActiveWalkStep] = useState(0);

  const sortedDemoQueue = useMemo(() => {
    const list = criticalArrived
      ? [...INITIAL_QUEUE, { id: '1002', name: 'Priya Patel', triage: 1, seq: 14 }]
      : [...INITIAL_QUEUE];
    return list.sort((a, b) => (a.triage !== b.triage ? a.triage - b.triage : a.seq - b.seq));
  }, [criticalArrived]);

  useEffect(() => {
    scrollStore.queueCritical = criticalArrived;
  }, [criticalArrived]);

  const filteredDemoPatients = useMemo(() => {
    const q = bstQuery.trim().toLowerCase();
    if (!q) return DEMO_PATIENTS;
    return DEMO_PATIENTS.filter(
      (p) => p.id.includes(q) || p.name.toLowerCase().includes(q) || p.blood.toLowerCase().includes(q)
    );
  }, [bstQuery]);

  // Lenis + GSAP ScrollTrigger + Shared Scroll Store + Velocity Tilt
  useEffect(() => {
    resetScrollStore();

    if (isStatic) {
      return () => {
        resetScrollStore();
      };
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    const onLenisScroll = (e: { velocity?: number }) => {
      scrollStore.velocity = e.velocity ?? 0;
      ScrollTrigger.update();
    };
    lenis.on('scroll', onLenisScroll);

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    let tiltRaf = 0;
    let currentTilt = 0;
    const updateTilt = () => {
      const targetTilt = Math.max(-2.2, Math.min(2.2, scrollStore.velocity * 0.08));
      currentTilt += (targetTilt - currentTilt) * 0.14;
      scrollStore.velocity *= 0.9;
      if (Math.abs(currentTilt) < 0.005) currentTilt = 0;

      const panels = rootRef.current?.querySelectorAll<HTMLElement>('.tilt-panel');
      if (panels) {
        panels.forEach((panel, idx) => {
          const dir = idx % 2 === 0 ? 1 : -1;
          panel.style.transform = `perspective(900px) rotateX(${(currentTilt * dir * 0.45).toFixed(3)}deg)`;
        });
      }
      tiltRaf = window.requestAnimationFrame(updateTilt);
    };
    tiltRaf = window.requestAnimationFrame(updateTilt);

    const ctx = gsap.context(() => {
      // Staggered Hero entrance
      gsap.from('.hero-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.09,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });

      // Section scroll progress & staggered reveals
      const sectionIds: Array<keyof typeof scrollStore.sections> = [
        'hero',
        'features',
        'walkthrough',
        'night',
      ];
      sectionIds.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            scrollStore.sections[id] = Number(self.progress.toFixed(4));
          },
        });
      });

      // Features guided camera focus across Reception -> Triage Bay -> Waiting Area
      const featuresEl = document.getElementById('features');
      if (featuresEl) {
        ScrollTrigger.create({
          trigger: featuresEl,
          start: 'top 65%',
          end: 'bottom 35%',
          scrub: 0.25,
          onUpdate: (self) => {
            scrollStore.featureFocus = Number(self.progress.toFixed(4));
            scrollStore.featuresActive = self.isActive;
          },
          onLeave: () => {
            scrollStore.featuresActive = false;
          },
          onLeaveBack: () => {
            scrollStore.featuresActive = false;
          },
        });
      }

      // Night transition: daylight fades smoothly to obsidian night and reverses cleanly
      const nightEl = document.getElementById('night');
      if (nightEl) {
        ScrollTrigger.create({
          trigger: nightEl,
          start: 'top 65%',
          end: 'top 15%',
          scrub: 0.25,
          onUpdate: (self) => {
            scrollStore.night = Number(self.progress.toFixed(4));
          },
          onLeave: () => {
            scrollStore.night = 1;
          },
          onLeaveBack: () => {
            scrollStore.night = 0;
          },
        });
      }

      gsap.from('.feature-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#features',
          start: 'top 78%',
          once: true,
        },
      });

      // Walkthrough story: pinned on desktop, scrubbed on all widths
      if (walkthroughStageRef.current) {
        const isDesktopPin = window.innerWidth >= 960;
        walkTriggerRef.current = ScrollTrigger.create({
          trigger: walkthroughStageRef.current,
          start: isDesktopPin ? 'top 90px' : 'top 60%',
          end: isDesktopPin ? '+=1100' : 'bottom 40%',
          pin: isDesktopPin,
          scrub: 0.25,
          onUpdate: (self) => {
            const p = Number(self.progress.toFixed(4));
            scrollStore.walkthroughProgress = p;
            scrollStore.walkthroughActive = self.isActive;
            const idx = Math.min(
              WALKTHROUGH_STEPS.length - 1,
              Math.floor(p * WALKTHROUGH_STEPS.length)
            );
            scrollStore.walkthroughStep = idx;
            setActiveWalkStep(idx);
          },
          onLeave: () => {
            scrollStore.walkthroughActive = false;
          },
          onLeaveBack: () => {
            scrollStore.walkthroughActive = false;
          },
        });
      }
    }, rootRef);

    return () => {
      walkTriggerRef.current = null;
      window.cancelAnimationFrame(tiltRaf);
      ctx.revert();
      ScrollTrigger.getAll().forEach((st) => st.kill());
      gsap.ticker.remove(onTick);
      lenis.off('scroll', onLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
      document.documentElement.classList.remove('lenis', 'lenis-smooth', 'lenis-stopped');
      resetScrollStore();
    };
  }, [isStatic]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { offset: -74 });
    } else {
      el.scrollIntoView({ behavior: isStatic ? 'auto' : 'smooth' });
    }
  };

  const handleSelectWalkStep = (idx: number) => {
    setActiveWalkStep(idx);
    const targetProgress = Math.min(0.99, (idx + 0.35) / WALKTHROUGH_STEPS.length);
    scrollStore.walkthroughStep = idx;
    scrollStore.walkthroughProgress = targetProgress;
    const st = walkTriggerRef.current;
    if (st && lenisRef.current && window.innerWidth >= 960) {
      const targetY = st.start + (st.end - st.start) * targetProgress;
      lenisRef.current.scrollTo(targetY);
    }
  };

  const currentStep = WALKTHROUGH_STEPS[activeWalkStep];
  const bedPercent = Math.round((occupiedBeds / 50) * 100);

  return (
    <div ref={rootRef} className={`landing-root ${!isStatic && !sceneDisabledByError ? 'has-3d' : ''}`}>
      {!isStatic && !sceneDisabledByError && (
        <Suspense fallback={null}>
          <HospitalSceneCanvas onFallback={() => setSceneDisabledByError(true)} />
        </Suspense>
      )}
      <RingCursor disabled={isStatic} />

      <div className="landing-foreground">
      {/* Top Navigation */}
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="landing-brand">
            <div className="landing-brand-mark">
              <HeartPulse size={19} strokeWidth={1.8} />
            </div>
            <span className="landing-brand-name">SmartER</span>
          </Link>

          <nav className="landing-nav-links" aria-label="Landing navigation">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="landing-nav-link"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('walkthrough')}
              className="landing-nav-link"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('night')}
              className="landing-nav-link"
            >
              Night Suite
            </button>
          </nav>

          <Link to={isAuthenticated ? '/dashboard' : '/login'} className="landing-cta-btn">
            <span>{isAuthenticated ? 'Open dashboard' : 'Sign in'}</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      {/* 1. HERO */}
      <section id="hero" className="landing-hero">
        <div className="landing-container">
          <div className="landing-hero-wash">
            <div className="landing-kicker hero-stagger">
              Private Clinical Triage · C++17 &amp; SQLite Engine
            </div>

            <h1 className="landing-hero-title hero-stagger">
              Every second, in the right order.
            </h1>

            <p className="landing-hero-sub hero-stagger">
              Calm emergency prioritization powered by custom Min-Heaps, O(1) Hash Table patient registries, Binary Search Trees, and Linked List visit histories.
            </p>

            <div className="landing-hero-actions hero-stagger" style={{ marginBottom: '26px' }}>
              <Link to={isAuthenticated ? '/dashboard' : '/login'} className="landing-cta-btn">
                <span>{isAuthenticated ? 'Open dashboard' : 'Sign in'}</span>
                <ArrowRight size={15} />
              </Link>

              <button
                type="button"
                onClick={() => scrollToSection('walkthrough')}
                className="landing-text-link"
              >
                <span>How it works</span>
                <ArrowDown size={14} />
              </button>
            </div>

            <div className="champagne-rule hero-stagger" />
          </div>
        </div>
      </section>

      {/* 2. FEATURES (4 Real Mini-Component Panels) */}
      <section id="features" className="landing-features">
        <div className="landing-container">
          <div className="landing-section-head landing-section-wash feature-reveal">
            <div className="landing-kicker" style={{ marginBottom: '10px' }}>
              Core Data Structures
            </div>
            <h2 className="landing-section-title">
              Built from deterministic clinical primitives.
            </h2>
            <p style={{ color: 'var(--l-secondary)', fontSize: '0.95rem' }}>
              Every queue, patient lookup, and visit record operates on purpose-built C++17 data structures synchronized in real time.
            </p>
          </div>

          <div className="landing-features-grid">
            {/* Panel (a): Min-Heap Triage Queue */}
            <div className="content-card tilt-panel feature-reveal">
              <div className="card-header" style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="card-icon-wrapper icon-danger" style={{ width: '34px', height: '34px' }}>
                    <Layers size={16} />
                  </div>
                  <div>
                    <h3 className="card-title" style={{ fontSize: '1.15rem' }}>Min-Heap Triage Queue</h3>
                    <p className="card-subtitle">Auto-reorders by acuity &amp; arrival in O(log n)</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCriticalArrived((v) => !v)}
                  className="btn-secondary"
                  style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                >
                  <RotateCw size={12} />
                  <span>{criticalArrived ? 'Reset Demo' : 'Simulate Critical'}</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {sortedDemoQueue.map((item, idx) => (
                  <div
                    key={item.id}
                    className="surface-inset"
                    style={{
                      padding: '9px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      borderColor: idx === 0 && criticalArrived ? 'var(--danger-border)' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        #{idx + 1}
                      </span>
                      <span style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-main)' }}>
                        {item.name}
                      </span>
                      <span className="id-chip">{item.id}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <TriageBadge level={item.triage} size="sm" />
                      <StatusBadge status="Waiting" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Panel (b): Patient Registry Search (BST & Hash Table) */}
            <div className="content-card tilt-panel feature-reveal">
              <div className="card-header" style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="card-icon-wrapper icon-blue" style={{ width: '34px', height: '34px' }}>
                    <Search size={16} />
                  </div>
                  <div>
                    <h3 className="card-title" style={{ fontSize: '1.15rem' }}>Patient Registry (BST)</h3>
                    <p className="card-subtitle">O(1) Hash lookup &amp; sorted BST traversal</p>
                  </div>
                </div>
              </div>

              <div style={{ position: 'relative', marginBottom: '12px' }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: '11px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-subtle)',
                  }}
                />
                <input
                  type="text"
                  value={bstQuery}
                  onChange={(e) => setBstQuery(e.target.value)}
                  placeholder="Filter demo registry (e.g. 1002, Priya, O+)..."
                  aria-label="Filter demo patient registry"
                  className="form-input"
                  style={{ paddingLeft: '32px', fontSize: '0.8rem' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {filteredDemoPatients.map((p) => (
                  <div
                    key={p.id}
                    className="surface-inset"
                    style={{
                      padding: '8px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span className="id-chip">{p.id}</span>
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                    </div>
                    <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {p.age}y · {p.blood}
                    </span>
                  </div>
                ))}
                {filteredDemoPatients.length === 0 && (
                  <div className="surface-inset" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                    No matching patient node in BST.
                  </div>
                )}
              </div>
            </div>

            {/* Panel (c): Visit History Timeline (Singly Linked List) */}
            <div className="content-card tilt-panel feature-reveal">
              <div className="card-header" style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="card-icon-wrapper icon-purple" style={{ width: '34px', height: '34px' }}>
                    <History size={16} />
                  </div>
                  <div>
                    <h3 className="card-title" style={{ fontSize: '1.15rem' }}>Visit History Timeline</h3>
                    <p className="card-subtitle">Chronological Singly Linked List per patient</p>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {DEMO_VISITS.map((v, idx) => {
                  const isSel = selectedVisitIdx === idx;
                  return (
                    <button
                      key={v.visitId}
                      type="button"
                      onClick={() => setSelectedVisitIdx(idx)}
                      className="surface-inset"
                      style={{
                        padding: '10px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        width: '100%',
                        borderColor: isSel ? 'var(--gold)' : undefined,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.83rem', color: 'var(--text-main)' }}>
                          {v.complaint}
                        </div>
                        <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {v.visitId} · {v.time}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <TriageBadge level={v.triage} size="sm" />
                        <StatusBadge status={v.status} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Panel (d): Bed Capacity Meter & Live Statistics */}
            <div className="content-card tilt-panel feature-reveal">
              <div className="card-header" style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="card-icon-wrapper icon-sage" style={{ width: '34px', height: '34px' }}>
                    <BedDouble size={16} />
                  </div>
                  <div>
                    <h3 className="card-title" style={{ fontSize: '1.15rem' }}>Bed Capacity &amp; Telemetry</h3>
                    <p className="card-subtitle">Real-time emergency bay utilization</p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setOccupiedBeds((b) => Math.max(0, b - 2))}
                    className="btn-secondary"
                    style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                    aria-label="Discharge two beds"
                  >
                    −2
                  </button>
                  <button
                    type="button"
                    onClick={() => setOccupiedBeds((b) => Math.min(50, b + 2))}
                    className="btn-secondary"
                    style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                    aria-label="Admit two beds"
                  >
                    +2
                  </button>
                </div>
              </div>

              <div className="surface-inset" style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '8px' }}>
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Emergency Bays Occupied</span>
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                    {occupiedBeds} / 50 ({bedPercent}%)
                  </span>
                </div>
                <div style={{ height: '7px', borderRadius: '999px', backgroundColor: 'var(--border-light)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${bedPercent}%`,
                      height: '100%',
                      backgroundColor: bedPercent > 80 ? 'var(--danger)' : 'var(--sage)',
                      transition: 'width 0.25s ease',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                <div className="surface-inset" style={{ padding: '10px 12px' }}>
                  <div className="card-label" style={{ fontSize: '0.66rem' }}>Queue</div>
                  <div className="font-serif tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--danger)' }}>
                    {sortedDemoQueue.length}
                  </div>
                </div>
                <div className="surface-inset" style={{ padding: '10px 12px' }}>
                  <div className="card-label" style={{ fontSize: '0.66rem' }}>In Care</div>
                  <div className="font-serif tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--sage)' }}>
                    {occupiedBeds}
                  </div>
                </div>
                <div className="surface-inset" style={{ padding: '10px 12px' }}>
                  <div className="card-label" style={{ fontSize: '0.66rem' }}>Registry</div>
                  <div className="font-serif tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--text-main)' }}>
                    {DEMO_PATIENTS.length}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. WALKTHROUGH (Pinned 6-step Patient Journey) */}
      <section id="walkthrough" className="landing-walkthrough">
        <div className="landing-container">
          <div ref={walkthroughStageRef} className="walkthrough-pin-stage">
            {/* Left Rail */}
            <div className="landing-section-wash" style={{ padding: '24px 26px' }}>
              <div className="landing-kicker" style={{ marginBottom: '10px' }}>
                Patient Journey Walkthrough
              </div>
              <h2 className="landing-section-title" style={{ marginBottom: '18px' }}>
                From doorway to discharge, without friction.
              </h2>

              <div className="walkthrough-rail">
                {WALKTHROUGH_STEPS.map((step, idx) => (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => handleSelectWalkStep(idx)}
                    className={`walkthrough-step-btn ${activeWalkStep === idx ? 'active' : ''}`}
                  >
                    <span className="walkthrough-step-num">{step.num}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--l-ink)' }}>
                        {step.title}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--l-secondary)', marginTop: '2px', lineHeight: 1.45 }}>
                        {step.sentence}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <div className="walkthrough-progress-track" aria-hidden="true">
                <div
                  className="walkthrough-progress-fill"
                  style={{ width: `${((activeWalkStep + 1) / WALKTHROUGH_STEPS.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Right Active Clinical Card */}
            <div className="content-card" style={{ padding: '32px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--l-champagne)', fontWeight: 700 }}>
                  STEP {currentStep.num} OF 06
                </span>
                <span className="id-chip">{currentStep.badge}</span>
              </div>

              <h3
                className="font-serif"
                style={{ fontSize: '2.1rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '10px' }}
              >
                {currentStep.title}
              </h3>

              <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.65, marginBottom: '24px' }}>
                {currentStep.sentence}
              </p>

              <div
                className="surface-inset"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <CheckCircle2 size={16} style={{ color: 'var(--sage)' }} />
                  <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>Priya Patel</span>
                  <span className="id-chip">1002</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <TriageBadge level={currentStep.triage} showSeverity />
                  <StatusBadge status={currentStep.status} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. NIGHT (Dark Obsidian Closing Section + Simple Footer) */}
      <section id="night" className="landing-night">
        <div className="landing-night-glow" />
        <div className="landing-container" style={{ position: 'relative', zIndex: 2 }}>
          <div
            className="font-mono"
            style={{
              fontSize: '0.72rem',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: '#C8A870',
              marginBottom: '16px',
            }}
          >
            24 / 7 Clinical Operations
          </div>

          <h2 className="landing-night-title">
            Calm under pressure. Built for the night shift.
          </h2>

          <p style={{ color: '#9BA5B1', fontSize: '1rem', maxWidth: '560px', lineHeight: 1.65, marginBottom: '30px' }}>
            Step into the live SmartER clinical console with full dark sanctuary mode, persistent SQLite records, and instant emergency queue control.
          </p>

          <Link to={isAuthenticated ? '/dashboard' : '/login'} className="landing-night-cta">
            <span>{isAuthenticated ? 'Open dashboard' : 'Sign in'}</span>
            <ArrowRight size={16} />
          </Link>

          <footer className="landing-footer">
            <div>
              <strong style={{ color: '#F2EFE9' }}>SmartER</strong> · Private Clinical Triage &amp; Patient Registry
            </div>
            <div className="landing-footer-links">
              <Link to="/dashboard" className="landing-footer-link">Dashboard</Link>
              <Link to="/dashboard/queue" className="landing-footer-link">Emergency Queue</Link>
              <Link to="/patients" className="landing-footer-link">Patient Registry</Link>
              <Link to="/visits" className="landing-footer-link">Visit History</Link>
              <Link to="/settings" className="landing-footer-link">Preferences</Link>
            </div>
          </footer>
        </div>
      </section>
      </div>
    </div>
  );
};

export default LandingPage;
