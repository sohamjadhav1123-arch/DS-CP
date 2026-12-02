# SmartER landing: scroll-craft brief

Self-authored under explicit creative delegation. Ameya asked for a "brilliant",
"very realistic", premium website with scrolling animations, new colours and new
fonts, and left the direction to us.

## The eight topics

1. **Vibe:** calm under pressure; a night-shift ER console; precise, quiet, alive. References: a hospital monitor at 3am, an air-traffic strip board, a well-made developer tool.
2. **Journey:** the board as it is right now, a patient arrives and is registered, the registry, a critical case jumps the queue, the visit is recorded, the visitor takes the desk.
3. **Energy:** calm open, rising during intake, calm registry, the queue is the loudest moment, the record and close settle.
4. **Feeling and the one moment:** see the curve and peak below.
5. **What no other site does:** scroll is the heap. Each notch of the wheel performs one real comparison of a min-heap sift-up.
6. **Range:** dense premium-minimal. Information-forward, small type where the data is, one accent.
7. **World:** distinct scenes on one surface (not a continuous flight).
8. **Assets:** none. No photography or footage, so the product's own surface is the world. Nothing was generated.

## Grammar

**Live surface** (uniqueness.md 2.3). SmartER is software and its honest pitch is
"watch what it does". Every panel is real markup computing its state from the
sample arrays in `frontend/src/landing/wardData.ts`, and the page says on its face
that it is a demo ward with sample data. Filmic, continuous world and the scrub
grammars lost because there are no real assets and a painted world would be the
low-poly diorama the skill bans. Editorial, poster, gallery, split stage and
cutlist lost because the argument is a working tool, not a text, a sentence, a
range, a comparison or a pulse.

## Feeling curve

1. Recognition: the ward board already running, a queue, bays, an ambulance inbound (parallax planes + tilt)
2. Tension: a new arrival is hashed, chained and walked down the BST step by step (pin)
3. Control: the visitor searches the registry and opens a visit history themselves (flow + in)
4. Relief (peak): a critical patient climbs the heap to the root, swap by swap (pin, largest span 4.2)
5. Trust: the visit as an append-only linked list pulled sideways (pan)
6. Readiness: a real sign-in input, cursor ready (flow + reveal)

**Peak:** "I scrolled and watched the critical patient climb the heap to the top, one swap at a time." Act 4.

**Tell-someone sentence:** It's the site where scrolling literally runs the emergency queue.

## Score

| Beat | Device | Why |
|---|---|---|
| Board | parallax planes + tilt | depth from the floor plan, queue, bays and arrival toast at four rates |
| Intake | pin + `--sc-p` steps | the frame holds while registration advances |
| Registry | flow + in | the quiet before the peak, operated by hand |
| Queue | pin + `--sc-p` steps (signature) | the heap holds still while scroll performs the sift-up |
| Record | pan | lateral travel reads as a sequence of nodes |
| Sign in | reveal + real form | the close is an input, not a button island |

Five families, none twice in a row, no scrub, no kinetic, no spotlight, no drift
(all banned or unneeded by the grammar). About 14.5 viewport-heights.

## Signature move

Scroll as the heap's playhead: each step of the wheel executes one real
comparison or swap of a min-heap insertion, with the tree, the array and a
comparison ledger in sync.

## Verification

Checked with headless Chromium at 1440x900, 390x844 and with reduced motion:
hero, intake mid-way, registry, queue mid and settled, record rail, close.
Not verified on a real phone.
