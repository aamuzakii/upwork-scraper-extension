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
3. **Something to memorize, not to work out.** The user finds cards that need thinking
   tiring. The test: *is this already in the head of a home technician with years of
   practice?* One fact per card, answered in a second or two.
   - **Home cards:** mostly numbers and names: the PLN voltage, the MCB size for 900 VA,
     the usual watts of a rice cooker, which cable goes where. No sums, no "how do you
     find the cause", no "why".
   - **IoT cards:** what a part is and does, and simple choices between parts.
   - The why goes in `extra`, in a line or two.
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
| `front` | a short question with one answer, or a term, e.g. `MCB` |
| `back` | the number or name, as short as possible |
| `extra` | why, in plain words, with a home or repeller example |

Use the same picture every time: electricity is water in a pipe. Voltage is the pressure,
current is the flow, resistance is how narrow the pipe is.

- `front`: `MCB size for a 900 VA house?`
- `back`: `4 A`
- `extra`: `450 VA = 2 A, 900 = 4 A, 1300 = 6 A, 2200 = 10 A.`

Programming an ESP32 belongs here if it is about the project; a general coding term goes
in the SWE deck.
