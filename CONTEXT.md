# CONTEXT

Glossary of domain terms used across this project. Implementation details belong in code, not here.

---

## Map terms

**Overview** — The default zoomed-out map view centered on `[3.2, 103.8]` at zoom 7, encompassing Peninsular Malaysia and Singapore. The "home" framing of the map.

**Branch** — A learning centre (教室). Rendered as a maroon clustered marker sized by `students` count. 38 branches across Malaysia and Singapore.

**Temple** — A monastery associated with the network. Currently two: 万福寺 (Ban Foo Monastery, Johor) and 吉祥宝聚寺 (BW Monastery, Singapore). Rendered with a `temple_buddhist` icon; not clustered.

---

## Presentation Mode

**Presentation Mode** — A fullscreen, ambient, looping slideshow that alternates map fly-tos with photo sequences. Entered via the slideshow button on the right-side control rail; exited via Esc or the auto-hiding Exit pill. Has no natural end.

**Region** — One of the four places with photo content: **Penang**, **Selangor**, **Ban Foo Monastery**, **BW Monastery**. Not the same as a Malaysian state — Ban Foo and BW are points (temples), Penang and Selangor are areas (states with multiple branches). Photos live under `picture/<Region>/`.

**Loop** — One full pass through all four regions in fixed order: Penang → Selangor → Ban Foo → BW → Overview → back to Penang. The Overview at the end of each loop is the only time the wide map reappears during a presentation; transitions between regions are direct.

**Map phase** — The portion of a region's turn where the map is the focus: a 2.5s `flyTo` (single-temple regions) or `flyToBounds` (multi-branch regions) brings the camera in, followed by a 3s **Region hold** during which the map sits crisp at the destination before photos take over. Branch and temple markers remain at full opacity throughout.

**Region hold** — A 3-second pause between the end of a region's fly-in and the start of its photo phase. The map has arrived at its destination but no photos are showing yet and no blur is applied; viewers see the region's branches/temple plainly on the map. Implemented in the Loop Controller as a distinct phase between `fly-region` and `photo`.

**Photo phase** — The portion of a region's turn where 12 photos play in sequence, each ~4s with a slow center zoom (1.0× → 1.15×) and 600ms crossfade. During this phase the map is blurred (12px) and dimmed (brightness 55%); markers fade to 15% opacity. The region name persists bottom-left in the active i18n language.
