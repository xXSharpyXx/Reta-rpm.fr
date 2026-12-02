# Session review by the Coach, and a round of workout UX fixes

Status: draft for approval. Written from the user's request (French, 2 Dec 2026) and a read of
the code. Nothing here is built yet.

## Intent

The person who trains with openGym wants two things:

1. **At the end of every session, an AI reads the session against the previous ones and decides
   what comes next** for each exercise: weight, reps, number of sets. Today "Next time" in the
   finish summary is the fixed progression rule (`lib/finish-compare.js` calling
   `buildPlannedEntry`), which does not read notes, treats an added lighter set as a plan
   change, and can raise reps for ever without raising the load.
2. **A set of everyday fixes** in the workout screen, the finish summary and the home screen.

Why it matters to them: they train to failure with their own drop sets, write notes ("mal de
dos" on Smith calves), and expect the app to understand that without changing the exercise.

## Goals

- Every finished session gets an AI read, automatically, when a Coach provider is available.
- The AI may change weight, reps and number of sets (add or remove sets). It may never swap or
  drop an exercise.
- It understands: drop sets and extra lighter sets (not a plan change), failure sets, RIR/RPE,
  exercise and session notes, stalls, the last ~8 sessions of each exercise.
- A note about pain explains why a session stopped. It does not lower next time's weight, and
  does not change the exercise, unless the note itself asks for it.
- Every proposed number is editable by typing, not only by +/-.
- Without a provider, offline, or on error: the existing rule engine answers, fixed so that it
  stops misreading drop sets. The summary never blocks.
- The explanation text is optional: a "Conseil" button at the bottom of the summary.

## Non-goals

- A shared API key shipped in the app or the repo. Refused: the repo is public and the key would
  be extractable from the bundle. Keys stay per user (phone secure storage) or per server
  (admin card). The pasted key must be revoked by its owner.
- Replacing the plan-level Coach (`create`, `refine`, `review`). This is a new, narrow task.
- Changing the exercise order or the exercise list from the AI.

## Anti-goals (a failure even if it "works")

- A wait the user cannot leave: the summary can be closed while the review runs.
- The AI quietly lowering weights after a painful set, or inventing sets from nowhere.
- Text sent to a provider without the existing Coach consent.

## Approaches considered

A. **New job kind in the existing Coach pipeline** (chosen by the user).
B. A separate AI setting only for the finish summary. Rejected: two key stores, two validators.
C. Better rules only. Kept as the fallback, not the main path: cannot read notes.

## Part 1: the end-of-session review (new Coach kind `next`)

### Flow

1. `doFinishWorkout` saves the workout as today and opens `FinishSummary`.
2. The summary starts the review job for the saved workout. Each exercise row in "Last time and
   next time" shows today and last time at once, and a small loading state in place of "Next
   time". No short cap (the user's call: a good programme is worth waiting about a minute for). The
   wait is explicit, with a progress state and a way to close the summary and let it finish
   in the background; the technical ceiling is the Coach's existing 5 minute provider timeout
   (`TIMEOUT_MS`), after which the rules' numbers stay.
3. When the result arrives each row shows the proposal (see UI below) and the reason, one line.
4. Nothing is saved to the plan until the proposal is stored (below). Closing the summary keeps
   whatever is shown, including the rules' numbers.

### Eligibility

Runs when the Coach is on and reachable (server Coach, or the phone's own key), the person has
given the Coach consent, and a daily cap on the phone is not exhausted. It ignores the Coach's
cadence (`api/coach/core/due.js`): it is per session by design. Nothing is skipped by rule:
cardio, timed exercises and deload sessions go to the AI too, which reads them for what they
are (the user's call). The payload carries each exercise's mode (reps, timed, cardio) and the
session's `noProg`/deload flag so the model can tell; the output fields it may set depend on
the mode (minutes and speed for cardio, seconds for timed).

### Payload (allowlist in `api/coach/core/payload.js`)

Per exercise of the session, only: id, today's sets (weight, reps, set type, drops, failure,
RIR/RPE, done), the same for up to 8 previous sessions, the exercise's current plan (sets,
reps range, weight, progression policy, increment), stall count, exercise note and session
note (free text, truncated), and unit. No name, no profile, no photos; pseudonym as today.

### Output (new schema, same `coach_contract`)

```
{ coach_contract, summary, exercises: [
  { id, weight, reps, sets, reason, painNote: bool } ] }
```

`summary` is the text behind the "Conseil" button.

### Validator (`api/coach/core/validate.js`, the security boundary)

- `id` must be an exercise of this session; each at most once; unknown ids rejected.
- `weight` on the exercise's increment grid, within [0.8, 1.1] of today's top working weight
  (my call, to be tuned), never below the bar floor.
- `reps` in the exercise's range or within +/-3 of it; `sets` within 1..10 and +/-2 of the plan.
- `painNote: true` means `weight` may not be below today's top weight unless the user's own
  note proposes it (the validator reads the note's text for that, conservative on doubt).
- One repair round, as every other kind. A failed round falls back to the rules.

The validator runs on the phone too (`coach-local.js` imports the core), so this lives only in
`api/coach/core/`.

### Where the decision is stored

Not in the routine (progression re-derives from history at every Start, and routine config
syncs field by field). A new `S.nextPlan[exerciseId] = { w, r, sets, from: workoutId, reason,
at }`. `buildPlannedEntry` reads it for the next session of that exercise and uses it in place
of `nextPrescription`; once that session is saved, it is cleared. It rides the existing sync
merge as one stamped entry per exercise (to verify in `sync-merge.js` and `api/sync-stamps.js`:
they are a hand-copied pair, change both together).

### Summary UI (`FinishSummary`, `LastAndNext` in `sheets.jsx`)

- Today, Last time: **Last time is shown larger, struck through only where it differs**
  (the user asked for the old reps and weight to be bigger). My call: a struck old value next to
  a larger new one.
- Next time: weight and reps are number fields (typing works, +/- stay), sets a stepper.
  Higher than today: green. Lower: red. Equal: neutral. Reason line below.
- A "Revert to base" action per row: restores the routine's own sets, reps and weight, never
  today's numbers. This replaces the current behaviour where refusing keeps what was lifted.
- A new exercise (`additions`, today `KeepInRoutine`) stays in the summary. Each is asked
  "Keep it for next time?" and always has a proposed weight, reps and sets, kept or not.
- "Conseil" button at the bottom opens the `summary` text. If the review has not finished it
  waits; if it fell back to rules it says so.
- The per-exercise validate button that "does nothing" has to be reproduced first: the current
  `LastAndNext` has no such button, so the reported one may belong to another build or sheet.
  Decision for the plan: reproduce, then fix at the root.

### The fallback rules, fixed

`progression.js` `readSession` and `finish-compare.js` `workSets` read every done row as a
working set. A lighter row added at the end (the user's habit to reach failure) lowers "top
weight" reads and keeps the extra set count. The fix: rows typed as drop (below) never count
for the base weight, nor towards the number of sets. Unit tests beside the code
(CONTRIBUTING.md requires them for progression changes).

## Part 2: workout screen

1. **Reorder screen.** A "Reorder exercises" entry in the session menu opens a page like the
   user's screenshot: round exercise image + name per row, a minus on the left to remove, a
   handle on the right, reorder by holding. Reuses the app's existing reorder machinery
   (`reorderProps`, used in Plan) rather than adding a library. Removing keeps today's
   remove-with-confirm behaviour for sets already logged.
2. **Reorder from the top chips.** The numbered chips (1, 2, 3, +) reorder by long press and
   drag, same component. The chips already show the superset link icon.
3. **Dégressif set type.** Drop sets already exist as a planned set shape (`type: 'dropset'`,
   `docs/dev/SET_TYPES.md`) but only through the exercise config sheet. Add it to the set row's
   own type picker, named "Dégressif" in French, so adding one mid-set is one tap, with the
   next weight prefilled by `nextDropWeight`. Locales: a new string goes into every pack.
4. **Superset, easy.** Pairing exists only inside the exercise "⋯" menu ("Make superset with
   previous/next"). Add a visible control on the exercise card header and on the Reorder
   screen (drag one onto another, or a link button between rows).

## Part 3: home screen

1. **Swipe between days, progressively.** The user says swiping on Home changes the day. This
   checkout's `views/Home.jsx` has no swipe and no selected day (only week arrows and a fixed
   "Today" row), so I cannot see the behaviour being described; the plan starts by finding it
   (another build or branch?). Target: the day card (selected day's session) follows the
   finger with the neighbouring day visible underneath and commits on release.
   `components/SwipeCards.jsx` already does exactly that in the workout (preview under the
   card, commit at 70 px or a fling), so Home reuses it.
2. **Widgets.** Home becomes a stack of widget cards: the calendar fixed on top, then body
   weight, measurements, and one card per block of the Stats page. Long press on any widget
   enters edit mode: a top-right button, reorder by drag, hide/show per widget. The choice
   is stored in `S` as an ordered list of widget ids (synced like other settings). The current
   cards (check-in, weight, streak) become widgets with no change of content.
3. Each Stats block that becomes a widget is split out of `views/Stats*.jsx` into a component
   under `components/`, rendered by both places. The list of which blocks is decided in the
   plan, starting with those that are already self-contained.

## Part 4: heart rate gap at the end

Reported: the watch's BPM stops before the end of the session. Suspected cause, to confirm by
reading `heart-rate.js` (`hrFromSamples`), `health-sync.js` and `watch-sync.js`: set windows
end at the last set's tick, and the session's own window is read from the workout's start to
`end`, so the minutes between the last tick and the Finish tap, and the rest after the last set,
are either never sampled or never attributed. Fix is a read-window and attribution change, with
a test on a sample series that runs past the last set. Sampling itself happens on the watch
(Apple) or Health Connect (Android), outside this repo's JS: if the gap is there, the answer
may be a setting or a platform limit, and I will say so rather than guess.

## Constraints that shape the build

- Dependency-light is a hard rule: no drag-and-drop or widget library.
- User text: plain, no em dashes. Strings in every locale pack (`check-locales`).
- Anything that decides what is lifted next is a pure helper in `frontend/src/lib` with a unit
  test beside it. The validator and schema live in `api/coach/core` and have tests in `api/test`.
- `api/openapi.yaml` and `scripts/build-coach-assets.mjs --check`, `build-api-docs.mjs --check`
  must pass if routes or prompts change. The new prompt is a file in `api/coach/prompts/`.
- Never send media or anything beyond the allowlisted payload to a provider.

## Order of work (agreed in conversation, adjusted)

1. Small display fixes: summary colours and larger old values; Home week swipe.
2. Summary bugs: number fields, revert to base, new exercise question, the dead button.
3. Workout screen: Reorder screen, chip reorder, Dégressif, superset control.
4. Heart rate gap.
5. The AI review (`next` kind), with the fixed fallback rules.
6. Home widgets.

Items 1 to 4 do not depend on 5. Item 5 is the largest and needs a Coach provider to test for
real; before that it is tested against the demo provider (`lib/coach-demo.js`) and fixtures.

## Left to the builder

The weight band (0.8 to 1.1) and set bounds, the prompt wording, the widget
list from Stats, the visual style of the Reorder screen (follow the screenshot), the French
wording of new strings.

## Calls I made, to check

- Home swipe is by day (the user's correction), built on `SwipeCards`; I could not find the existing day swipe in this checkout.
- Refusing a proposal goes back to the routine's base, not to something lighter than today.
- Decisions stored in `S.nextPlan`, not in the routine.
- No short cap on the review; ceiling is the existing 5 minute provider timeout, then rules.
- The review covers every exercise, cardio, timed and deload included.
