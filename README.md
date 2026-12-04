[![make.fun · u-akun-cuan-first-note-badge-presentation-sprint-43a29b52](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52)
[![rank](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/ovokai/first-note-badge-20261208/rank.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/leaderboard)
[![reward](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/ovokai/first-note-badge-20261208/reward.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52)

# FIRST NOTE: Badge Presentation Sprint — entry

A zero-dependency Node program (`main.ts`) that presents the entrant's
SYMPHONY Detail Passport. It reads the passport screenshot in
`assets/passport.png`, crops the document header — MUSIC PASSPORT,
Passport No. 439, the melody staff with the eight notes
E4 · E4 · A5 · D5 · C4 · G5 · G5 · G5, and the identity grid naming
ovokai.ai and Prelude Pass #439 — and the SOUNDCHECK STAMPS row, then
stacks both crops large on a dark navy 1024×1024 canvas with a thin gold
frame and a gold ring around the FIRST NOTE stamp.

The PNG decoder/encoder, area-average resampler and drawing code are
hand-written on the Node standard library alone. The program writes one
image, `entry.png` (1024×1024), to `$MAKEFUN_OUTPUT_DIR` (or `./out`).
