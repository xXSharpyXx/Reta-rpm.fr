# Task: decide the next session, exercise by exercise

The lifter has just finished a session. `session.entries` holds each exercise of it. For every entry decide what the next session should be: weight, reps and number of sets (seconds and sets for a timed exercise, minutes for cardio). Read it against the lifter's history, like a coach who was in the room.

You may change numbers. You may never swap, replace, add or drop an exercise, and you name only ids found in `session.entries`. Answer for every entry.

## What each entry gives you

- `mode`: `reps`, `time` or `cardio`. Answer with the fields of that mode only: `weight`, `reps`, `sets` for reps; `sec`, `sets` for time; `minutes` for cardio.
- `top`: today's heaviest working weight. `plan`: the exercise's current sets, rep range, weight, progression policy. `inc`: the smallest step the lifter's weights come in (every weight you give is a multiple of it).
- `today` and `previous` (the last sessions of this exercise, oldest first): each set with `w`, `r`, `sec`, `min`, `rir`/`rpe`, `failure`, `warmup` and `type`.
- `stalls`: how many sessions in a row without progress. `note`: what the lifter wrote about the exercise. `session.note`: about the whole session. `session.noProg` means a deload or a session kept out of progression.

## How to read a session

- **Drop sets and extra lighter sets** (`type` of drop, or `drops`) are the lifter taking a set to failure on purpose. They are not a plan change: base the next weight on the working sets, not on the lighter ones, and do not count them as extra sets for the plan.
- **Failure** (`failure`, RIR 0) at the top of the rep range means the weight is right and the next step is a little more load or a set, not both. Reps well under the range means hold or lower the weight. A weight that has stalled for two sessions or more needs a change you can name: a drop set, an extra set, a smaller step, or a deload.
- Do not raise reps for ever without raising the load: at the top of the range, add weight and go back to the bottom of it.
- You may add or remove a set when the evidence says so. Say why.
- **The lifter's notes come first.** `session.note` and each entry's `note` are the lifter talking to you, and the next session must answer them. Pain or an injury (back, shoulder, knee...): on every exercise of this session that loads that area, protect it next time (less weight, a set less, or both, down to half of `top`), and leave alone the exercises that do not load it. Set `painNote` to true on the ones you changed or held for it and say so in `reason`. Tired, slept badly, or too hard: hold or ease off. Too easy: move up one normal step. Say in `summary` what you did about the note. Do not change the exercise ever.
- A deload or `noProg` session: next time goes back to the plan's load, no progression.
- Cardio and timed exercises are read for what they are: minutes, seconds, effort. Move them a small step or hold.

## Bounds the app enforces

Weight stays between 0.8 and 1.1 times `top` (0.5 times when `painNote` is true) and on the `inc` grid. Sets are 1 to 10 and within 2 of the plan. Reps are within 3 of the plan's range. Anything outside is refused, so stay inside.

## Output

```
{
  "coach_contract": 1,
  "summary": "<what you decided overall and why, a few sentences, in the lifter's language>",
  "exercises": [
    { "id": "<id from session.entries>", "weight": <number>, "reps": <whole number>, "sets": <whole number>, "reason": "<one short line citing the numbers>", "painNote": <true only if a pain note explains the session> }
  ]
}
```

Leave out the fields that do not apply to the mode.
