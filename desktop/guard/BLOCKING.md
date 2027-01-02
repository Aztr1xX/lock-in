# How blocking works

Two modes. New people get normal. Strong is only turned on by someone who has read what it installs: on its own
page in Settings, Blocking, or in setup after a yes to "Do you use YouTube to study?".
Someone who had blocking before there was a choice keeps strong until they change it.

| | Normal | Strong |
| --- | --- | --- |
| Study Shrub Guard, a Windows service running as SYSTEM | yes | yes |
| Sites in the hosts file, during a round | yes | yes |
| Browsers' secure DNS off, resolvers and QUIC stopped by a firewall rule, during a round | yes | yes |
| Chosen apps kept closed | yes | yes |
| YouTube | shut, or filtered by the browser add-on | filtered by the Guard |
| WinDivert driver | never on the PC | loaded during a round |
| Certificate | never | a new one each round |

## What normal mode can't stop

- Addresses of a site that aren't in `MORE` in `src/hosts.rs`. The hosts file has no wildcards.
- VPNs. Strong mode also only stops Opera's.
- A browser using secure DNS from a resolver we don't list.
- A site already open over IPv6, for as long as that connection lasts. IPv4 ones are cut.
- A second profile of a browser that has the add-on in its first. Both look like one browser.
- An admin who stops the service. That is true of strong mode too.

It also can't show "This can wait" on a blocked site, or notice that someone tried one: both need
the certificate. So in normal mode a blocked site never counts against a round.

## Strong mode, browser by browser

Tested on Windows on 2026-12-25 with `scripts/browsers.mjs` (the Browsers workflow), on the real YouTube:

| | Blocked sites shut | Lessons open, music videos held back |
| --- | --- | --- |
| Chrome, Edge, Brave, Opera, Vivaldi | yes | yes. One that was already open can need a refresh in the first 10 seconds or so |
| Firefox | yes | only if it is opened after the round starts, so again for every round |
| LibreWolf | yes | no, YouTube is shut |

Firefox reads Windows' certificates as it opens and not again, and every round has a new one. LibreWolf
doesn't read them. Without the certificate they show an error instead of "This can wait" or a lesson.
Keeping one certificate for longer would fix Firefox, but the PC would then trust it outside rounds too.

The test looks at pages, not at playback, which YouTube doesn't allow on GitHub's machines. Other
browsers (Arc, Zen, Waterfox, DuckDuckGo, Tor) and private windows are not tested.

## What a round's start interrupts

Starting a round in normal mode cuts every browser's open HTTPS connections once (IPv4). Pages
reconnect by themselves, but an upload, download or online test that is halfway can fail, so start the
round first. For the next 65 seconds only connections to the blocked sites' own addresses are cut, as
looked up just before they were shut. The same goes when YouTube is shut or the hosts file is put right
mid round. Another site is only touched if it shares an address with a blocked one, as sites behind the
same host sometimes do. Strong mode cuts connections with its driver instead.

## When YouTube is open in normal mode

`src/addon.rs` decides, every second. All of these must be true, or it goes back in the hosts file:

- the add-on has reported in the last 8 seconds;
- it is allowed in private windows;
- every browser with a window open has it.

If YouTube isn't on the person's list, the add-on changes nothing.

## Security notes

- **The add-on** can see YouTube only. It has no server and sends nothing out. It talks to the Guard
  through a helper the browser starts, which accepts only our add-on's id. It can learn whether a round
  is on and when it ends, and can't start, stop or change one.
- **Someone who edits the add-on or fakes its messages** can open unfiltered YouTube on their own PC.
  They would be cheating themselves, and gain no more than by removing blocking. They can't reach other
  sites, other people or the Guard's admin rights this way.
- **The mode** is a file only admins can write, so changing it always takes Windows' prompt.
- **The driver** isn't in the installer. The app downloads it from its own release when strong is
  chosen. The app and then the Guard check it against `windivert/SHA256SUMS`, and the Guard writes the
  bytes it checked, so swapping the file in between does nothing.
- **A round counts as blocked** only while the block really holds (`holding` in the Guard's status).
  In normal mode that means the hosts file is exactly as written. If something changes it, the Guard
  puts it back within a second or two, at most once every 10 seconds.
- **Who the Guard listens to** (`src/caller.rs`): the app at the place it was in when blocking was set
  up, a program running as admin, and its own helper, which may only report for the add-on. It asks
  Windows which program is on the other end of each connection, so having the control key isn't enough.
  If the app has moved, Home offers to set blocking up again. `scripts/smoke-callers.ps1` checks this.
- **The app checks the Guard too:** it only talks to the port if Windows' LockInGuard service is what is
  listening there, so nothing can pretend to be the Guard.
- **Windows' updates and virus protection** can't be blocked (`NEVER_BLOCK` in `src/hosts.rs`).
- **Paths** come from Windows, not from environment variables, and Windows' tools are run by full path
  (`src/places.rs`), because the installer has admin rights and other programs can set those variables.
- **If the Guard stops by itself,** Windows starts it again, and the block still ends on time.

## Removing it

Settings, Blocking, Remove blocking, or uninstalling the app and answering Yes. Both run
`lockin-guard uninstall`, which removes the service, its folder, the driver, any certificate, the
browser settings and the add-on's link. `scripts/smoke-normal.ps1` checks that nothing is left.

## Changing the Guard

Raise `MIN_GUARD` in `src/round/guard.ts` to the next release's version, so Home offers the update.
Word lists for YouTube live in `extension/words.json` and are used by both modes.

## The add-on

An optional extra for normal mode. The app offers strong mode for lessons and only mentions the add-on
once a browser has it.

`../extension`, plain files with no build step. To try it: open `chrome://extensions`, turn on
Developer mode, choose Load unpacked and pick the folder, agree on the page that opens, then turn on
Allow in Incognito. Until the person agrees it reads nothing and doesn't talk to the Guard, so YouTube
stays shut in rounds. Its welcome page can also filter YouTube for 5 minutes with no app and no round,
which is how the store's reviewers can test it.

`npm run pack:addon` writes the zip the Chrome Web Store takes: the same files without the tests and
without the manifest's `key`, which the store refuses. Raise `version` in its manifest for every upload.

It isn't in a store yet. The store gives it its own id as soon as the zip is uploaded as a draft, before
anything is sent for review. Add that id to `IDS` in `src/addon.rs` and release the app before sending
the add-on for review, or it can't reach the Guard. Once it is public, Settings, Blocking
(`BlockingSettings.svelte`) can link to its store page as another way.

What it reads and stores is promised in the store's privacy answers and on the privacy page. Changing
that in `extension/` means changing both, and asking people again.
