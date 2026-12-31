# Google Photos import: upload two photos at once

Status: draft for discussion. Builds on the batch duplicate check.

## Problem

The import finishes one photo completely before it starts the next. While a photo is sent and the server stores it, the
browser does nothing else. One user on a Synology DS918+ saw about 35 photos a minute with the other jobs paused and the
NAS at roughly 12 to 14% CPU. That was v6.0.1, which still read a zip's whole file table again for every photo. The
redesign fixed that, so **the current speed has to be measured before anything else.** If the reading was what held it
up, there may be little left to gain here.

The redesign left this out on purpose: "Parallel uploads would change server load and memory use and are not part of
this change." This document proposes it as that separate change.

## Design

- **Two uploads at a time.** That is the default of `ExecutorQueue`, and what the first import design planned.
- **Reading stays one at a time and in order.** A .tgz can only be read forwards, and reading two places in one zip
  from a hard disk is slower. A window of photos is read and checked first (see the batch duplicate check), then two
  uploads share it.
- **Memory** is what the window already allows: 64 MB. A photo over 32 MB has a window, and so the connection, to itself.
- **No setting at first.** If tests show that slow servers suffer, the number becomes an option.

## State that changes

| Today | Becomes |
| --- | --- |
| `currentItem` | the photo that started last |
| `#currentBytes` | sum over the photos in flight |
| `#queue.shift()` after each photo | a photo leaves the queue when it is finished, whichever that is |
| rate per photo | bytes finished over wall-clock time, or two uploads would each look half as fast |

## Behaviour that must not change

- **Pause** starts nothing new and lets the uploads in flight finish. **Stop** does the same, then stops.
- A failed photo is listed and does not hold up the other slot.
- Albums are filled only once both slots are empty.
- Logging out ignores both results.
- Two identical photos in flight at once: the server's own duplicate handling answers for the second. This needs a test
  against a real server, not only a mock.

## Tests

- No more than two uploads run at once, and exactly one when a photo is over 32 MB.
- The second photo finishing before the first is counted correctly.
- Stop with two in flight, then Continue: nothing is lost or sent twice.
- One slot failing, both failing, and a retry of both.
- Progress and remaining time never go backwards.
- A .tgz is read once.
- End to end: two identical photos give one asset and one duplicate.

By hand: the same 2,000 photos with one and with two uploads, on a fast server and on a slow NAS, with photos per
minute, server CPU and browser memory.

## Compatibility and risk

Web only. No API or database change. The risk is load on small servers: each upload also starts background jobs.
The change should not be merged unless the NAS measurement shows a clear gain.
