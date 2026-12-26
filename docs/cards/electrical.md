# Electrical deck

Practical electricity for the home, and the basics for small IoT projects.

Read `common.md` first, then check every card against the goal below.

## Why this deck exists

The user studied Chinese, not engineering or computer science, and starts from zero.
They have read the formulas before and forgot them again. There are two goals:

1. **Handle electricity at home.** They run a household with children, and electrical
   problems are unavoidable: a breaker that trips, a hot plug, a dead lamp. They want to
   understand what is happening, do the simple things safely, and know when to call an
   electrician.
2. **Build IoT projects as a hobby.** The dream is a cat repeller and a mouse repeller,
   perhaps a mini robot that chases them away.

Both stand on the same few basics (voltage, current, resistance, power), so they share one
deck. If the IoT part passes about 50 cards, suggest splitting it off.

The goal is **not** to become an electrical engineer or to pass an exam.

## Check each card before adding it

A card must pass all of these. If it does not, rewrite it or leave it out, and say so.

1. **Useful:** does it help with something at home, or with building the repeller? If you
   cannot name the moment they would use it, leave it out.
2. **Plain:** would someone with no technical background understand it? Explain any other
   technical word in the card itself. New cards come in random order, so never rely on
   an earlier one.
3. **A situation, not a bare formula:** ask "How many amps does a 350 W iron take?", not
   "What is Ohm's law?". Show the sum in the answer. This is what makes formulas stick.
4. **Safe:** see below.
5. **True in Indonesia:** 220 V, 50 Hz, house power in VA (900, 1300, 2200), rupiah.
   Add the local word where it helps: korsleting, arde, tespen.

If the user asks for a topic that fails the first check, such as circuit theory, add it
anyway, because they asked, but tie it to one of the two goals.

## Safety

- A card on anything at 220 V says to switch off the MCB and test first, or to leave it
  to an electrician. New wiring and the panel are always for an electrician.
- IoT cards stay at low voltage (3.3–12 V).
- Check numbers (cable sizes, currents, wire colours) before adding them. A wrong one
  here can hurt someone. If unsure, leave the number out.
- Be honest about what works. For example, there is little evidence that ultrasonic
  sound keeps mice away for long.

## The card

| Column | Content |
|---|---|
| `deck` | `Electrical` |
| `front` | a question about a real situation, or a term, e.g. `MCB` |
| `back` | one short line, with the sum if there is one |
| `extra` | why, in plain words, with a home or repeller example |

Use the same picture every time: electricity is water in a pipe. Voltage is the pressure,
current is the flow, resistance is how narrow the pipe is.

- `front`: `A house has 1300 VA at 220 V. At about how many amps does the MCB trip?`
- `back`: `About 6 A (1300 ÷ 220)`
- `extra`:

```
Current = power ÷ voltage.
A rice cooker cooking (350 W) plus an air conditioner (800 W) is about 1150 W. Add an iron (350 W) and you are over the limit, so it trips.
```

Programming an ESP32 belongs here if it is about the project; a general coding term goes
in the SWE deck.
