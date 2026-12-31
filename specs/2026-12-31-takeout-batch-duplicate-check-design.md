# Google Photos import: check duplicates in batches

Status: draft for discussion. Builds on `2026-12-22-google-photos-import-redesign-design.md`.

## Problem

Repeating an import is the documented way to carry on after the tab was closed. Every photo already on the server is
then unpacked, hashed and checked, and `uploadTakeoutItem` sends one `POST /assets/bulk-upload-check` per photo with a
single entry in it. The endpoint already accepts many. On a slow server or link, tens of thousands of round trips add up.

## Measure first

This only removes round trips. Unpacking and hashing stay, and may be the larger part. Before writing the change, time
unpack, hash, check and upload separately while repeating an import of at least 5,000 photos. If the check is under
about 10% of the time per photo, this change is not worth its complexity and should be dropped.

## Design

`prepareTakeoutItems` (`takeout-prepare.ts`) reads and hashes the photos of a window, one after the other, and asks the
server about all of them at once. `uploadTakeoutItem` takes one prepared photo and does what follows the check today.

- **Window:** up to 20 photos or 64 MB of contents, whichever comes first. A photo over 32 MB goes in a window alone.
- **Contents are kept until the photo is finished.** Unpacking again would be slower for new photos, and for a .tgz it
  would restart the archive, which can only be read forwards.
- **The request `id` is the position in the window.** It is the file name today, which is not unique in a window.
- **Order is kept,** so a .tgz is still read once from start to end.

## Behaviour that must not change

- If the check fails, the photos in that window are uploaded and the server decides, as now.
- The pending-upload record (`takeoutMetadataManager`) is still written before each upload and cleared as now.
- Pause and Stop take effect after the current photo. Photos that were read but not uploaded are kept, so that a .tgz
  does not start over, and the server is asked about them again first: the library may have changed in the meantime.
- Logging out or resetting drops the window.
- A trashed duplicate is still counted on its own.
- Two identical photos in one window are both reported as new. The server turns the second away and it is counted as a
  duplicate.

## Tests

In `takeout-uploader.spec.ts` and `takeout-import-manager.spec.ts`:

- 45 small photos make 3 check requests, and a photo over 32 MB is checked alone.
- Two photos with the same name in one window each get their own result.
- A failed check uploads the whole window.
- Stop in the middle of a window, then Continue: every photo is handled exactly once.
- A .tgz source is read forwards only.
- Trashed and normal duplicates in one window are counted separately.

By hand: repeat a real import of 5,000 or more photos, with timings before and after.

## Compatibility

Web only. No server, API or database change. The endpoint and its fields are unchanged, so an older server works too.
No upstream file is touched.

## Open question

Is 64 MB of held contents acceptable on phones and small laptops?
