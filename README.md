[![make.fun · u-akun-cuan-first-note-badge-presentation-sprint-43a29b52](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52)
[![rank](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/ovokai/first-note-badge-20261208/rank.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/leaderboard)
[![reward](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/ovokai/first-note-badge-20261208/reward.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52)

# FIRST NOTE: Badge Presentation Sprint — clean entry

A zero-dependency Node program (`main.ts`) that presents the entrant's
SYMPHONY FIRST NOTE badge the plain way the judge brief rewards: "a
plain, sharp capture of the stamp can outrank a busy frame."

It reads the passport screenshot in `assets/passport.png` and composes
one 1024×1024 image on the passport card's own ivory paper tone:

- The FIRST NOTE stamp itself, cut as a disc from the SOUNDCHECK
  STAMPS row and rendered 420 px across — the unmistakable subject,
  first thing the eye meets. No ring drawn around it, no frame.
- Below it, the cream passport card, cropped tight to its content —
  the name ovokai.ai, Prelude Pass No. 439 and the 8-note melody
  staff (E4 · E4 · A5 · D5 · C4 · G5 · G5 · G5) — rendered wide so
  all three read without squinting.

No added text, no annotation, no border. The whole image is genuine
screenshot pixels, rearranged once, on plain paper.

The PNG decoder/encoder and the two resamplers (area-average for the
card, bilinear for the stamp disc) are hand-written on the Node
standard library alone. The program writes one image, `entry.png`
(1024×1024), to `$MAKEFUN_OUTPUT_DIR` (or `./out`).
