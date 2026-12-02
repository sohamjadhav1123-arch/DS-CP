/* Sample data and the real algorithms the landing page runs on it.
   Every panel on the landing page computes its state from these arrays, so the
   page shows the same data structures the C++ engine uses, on a labelled demo
   ward rather than on painted screenshots. */

export interface WardPatient {
  id: number;
  name: string;
  age: number;
  blood: string;
  city: string;
}

export interface HeapEntry {
  id: number;
  name: string;
  triage: number;
  seq: number;
  complaint: string;
}

export const REGISTRY: WardPatient[] = [
  { id: 1004, name: 'Vishal Patel', age: 19, blood: 'AB+', city: 'Metro City' },
  { id: 1001, name: 'Rahul Sharma', age: 30, blood: 'A+', city: 'Metro City' },
  { id: 1008, name: 'Meera Raman', age: 41, blood: 'O-', city: 'Harbour' },
  { id: 1003, name: 'Darsh Jaiswal', age: 28, blood: 'O+', city: 'Suburbs' },
  { id: 1006, name: 'Sana Shaikh', age: 34, blood: 'B-', city: 'Old Town' },
  { id: 1009, name: 'Arjun Mehta', age: 52, blood: 'A-', city: 'Metro City' },
  { id: 1013, name: 'Kabir Singh', age: 23, blood: 'B+', city: 'Harbour' },
];

/** The patient who walks in during the intake act. */
export const ARRIVAL: WardPatient = {
  id: 1002,
  name: 'Priya Patel',
  age: 25,
  blood: 'B+',
  city: 'Metro City',
};

export const HASH_SIZE = 11;
export const hashOf = (id: number) => id % HASH_SIZE;

/** Separate-chaining hash table, built by inserting in registry order. */
export function buildHashTable(patients: WardPatient[]): number[][] {
  const table: number[][] = Array.from({ length: HASH_SIZE }, () => []);
  patients.forEach((p) => table[hashOf(p.id)].push(p.id));
  return table;
}

/* --------------------------------------------------------------- BST -- */
export interface BstNode {
  key: number;
  left: BstNode | null;
  right: BstNode | null;
}

export function bstInsert(root: BstNode | null, key: number): BstNode {
  if (!root) return { key, left: null, right: null };
  if (key < root.key) root.left = bstInsert(root.left, key);
  else root.right = bstInsert(root.right, key);
  return root;
}

export function buildBst(keys: number[]): BstNode | null {
  return keys.reduce<BstNode | null>((r, k) => bstInsert(r, k), null);
}

/** Keys compared on the way down while inserting `key`, plus the direction taken. */
export function bstPath(root: BstNode | null, key: number): Array<{ key: number; dir: 'left' | 'right' }> {
  const path: Array<{ key: number; dir: 'left' | 'right' }> = [];
  let n = root;
  while (n) {
    const dir = key < n.key ? 'left' : 'right';
    path.push({ key: n.key, dir });
    n = dir === 'left' ? n.left : n.right;
  }
  return path;
}

export interface BstLayoutNode {
  key: number;
  x: number; // 0..1
  depth: number;
  parent: number | null;
}

/** In-order index for x, depth for y. Classic tidy-enough layout for a small tree. */
export function layoutBst(root: BstNode | null): BstLayoutNode[] {
  const out: BstLayoutNode[] = [];
  let i = 0;
  const count = (n: BstNode | null): number => (n ? 1 + count(n.left) + count(n.right) : 0);
  const total = count(root);
  const walk = (n: BstNode | null, depth: number, parent: number | null) => {
    if (!n) return;
    walk(n.left, depth + 1, n.key);
    out.push({ key: n.key, x: (i + 0.5) / total, depth, parent });
    i += 1;
    walk(n.right, depth + 1, n.key);
  };
  walk(root, 0, null);
  return out;
}

export function inOrder(root: BstNode | null): number[] {
  if (!root) return [];
  return [...inOrder(root.left), root.key, ...inOrder(root.right)];
}

/* ---------------------------------------------------------- Min-heap -- */
export const heapLess = (a: HeapEntry, b: HeapEntry) =>
  a.triage !== b.triage ? a.triage < b.triage : a.seq < b.seq;

export const WAITING: HeapEntry[] = [
  { id: 1001, name: 'Rahul Sharma', triage: 3, seq: 5, complaint: 'Fractured wrist' },
  { id: 1006, name: 'Sana Shaikh', triage: 2, seq: 6, complaint: 'Asthma attack' },
  { id: 1009, name: 'Arjun Mehta', triage: 4, seq: 7, complaint: 'Lower back pain' },
  { id: 1004, name: 'Vishal Patel', triage: 3, seq: 8, complaint: 'Deep laceration' },
  { id: 1008, name: 'Meera Raman', triage: 2, seq: 9, complaint: 'Chest tightness' },
  { id: 1003, name: 'Darsh Jaiswal', triage: 4, seq: 10, complaint: 'Ankle sprain' },
  { id: 1013, name: 'Kabir Singh', triage: 5, seq: 11, complaint: 'Prescription refill' },
];

export const CRITICAL: HeapEntry = {
  id: ARRIVAL.id,
  name: ARRIVAL.name,
  triage: 1,
  seq: 14,
  complaint: 'Acute chest pain',
};

export function heapPush(heap: HeapEntry[], e: HeapEntry): HeapEntry[] {
  const h = [...heap, e];
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (!heapLess(h[i], h[p])) break;
    [h[i], h[p]] = [h[p], h[i]];
    i = p;
  }
  return h;
}

export const buildHeap = (entries: HeapEntry[]) => entries.reduce(heapPush, [] as HeapEntry[]);

export interface HeapFrame {
  heap: HeapEntry[];
  focus: number | null; // index of the moving entry
  compare: number | null; // index it is being compared against
  line: string;
  kind: 'idle' | 'append' | 'compare' | 'swap' | 'settle';
}

const tag = (e: HeapEntry) => `(L${e.triage}, #${e.seq})`;

/** Every intermediate state of one sift-up, so scroll can step through them. */
export function siftUpFrames(start: HeapEntry[], e: HeapEntry): HeapFrame[] {
  const frames: HeapFrame[] = [
    { heap: start, focus: null, compare: null, kind: 'idle', line: `${start.length} waiting. Root is ${start[0].name} ${tag(start[0])}.` },
  ];
  const h = [...start, e];
  let i = h.length - 1;
  frames.push({ heap: [...h], focus: i, compare: null, kind: 'append', line: `push ${e.name} ${tag(e)} at index ${i}, the end of the array.` });
  while (i > 0) {
    const p = (i - 1) >> 1;
    const wins = heapLess(h[i], h[p]);
    frames.push({
      heap: [...h],
      focus: i,
      compare: p,
      kind: 'compare',
      line: `compare ${tag(h[i])} with parent ${tag(h[p])} at index ${p}: ${wins ? 'higher priority' : 'not higher'}.`,
    });
    if (!wins) break;
    [h[i], h[p]] = [h[p], h[i]];
    frames.push({ heap: [...h], focus: p, compare: null, kind: 'swap', line: `swap. ${e.name} moves up to index ${p}.` });
    i = p;
  }
  frames.push({
    heap: [...h],
    focus: i,
    compare: null,
    kind: 'settle',
    line: i === 0 ? `settled at the root. Next to be seen: ${h[0].name}.` : `settled at index ${i}.`,
  });
  return frames;
}

/* ----------------------------------------------------- Patient journey -- */
export const JOURNEY = [
  { title: 'Arrives', sentence: 'The patient enters the emergency suite. Arrival sequence and timestamp are locked immediately.', badge: 'Arrival #14', triage: 2, status: 'Waiting', time: '02:47' },
  { title: 'Registered', sentence: 'Demographics index into the hash table for O(1) lookup and the BST for sorted access.', badge: `Slot ${hashOf(ARRIVAL.id)}, chained`, triage: 2, status: 'Waiting', time: '02:48' },
  { title: 'Triaged', sentence: 'A clinician assigns acuity from Level 1 (Critical) to Level 5 (Non-Urgent).', badge: 'Level 2 to 1', triage: 1, status: 'Waiting', time: '02:51' },
  { title: 'Queued', sentence: 'The min-heap places the patient ahead of lower-acuity cases while keeping arrival order fair.', badge: 'Heap root', triage: 1, status: 'Waiting', time: '02:51' },
  { title: 'Seen', sentence: 'Extracting the heap root routes the highest-priority patient straight to an available bay.', badge: 'Bay 04', triage: 1, status: 'In Treatment', time: '02:53' },
  { title: 'Discharged', sentence: 'Outcome and diagnosis append to the patient’s singly linked visit history, permanently.', badge: 'Visit saved', triage: 1, status: 'Discharged', time: '06:20' },
];

export const PAST_VISITS: Record<number, Array<{ visitId: string; when: string; triage: number; complaint: string; status: string }>> = {
  1002: [
    { visitId: 'VIS-101-1002-2', when: '14 Aug, 10:00', triage: 2, complaint: 'Tachycardia workup', status: 'Admitted' },
    { visitId: 'VIS-101-1002-1', when: '02 Jun, 18:40', triage: 4, complaint: 'Follow-up ECG', status: 'Discharged' },
  ],
  1001: [{ visitId: 'VIS-101-1001-1', when: '11 Nov, 09:15', triage: 3, complaint: 'Fractured wrist', status: 'In Treatment' }],
  1004: [{ visitId: 'VIS-101-1004-1', when: '30 Oct, 22:05', triage: 3, complaint: 'Deep laceration', status: 'Discharged' }],
  1008: [
    { visitId: 'VIS-102-1008-2', when: '19 Nov, 01:30', triage: 2, complaint: 'Chest tightness', status: 'Admitted' },
    { visitId: 'VIS-102-1008-1', when: '03 Mar, 13:10', triage: 5, complaint: 'Vaccination', status: 'Discharged' },
  ],
};
