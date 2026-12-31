# Landing images — source and usage status

| File | Content |
|---|---|
| `hero-key-1978.webp`, `hero-key-1236.webp`, `hero-key-mobile-880.webp` | Hero key visual (Cristiano Ronaldo), opaque, black background |
| `hero-mask-1236.webp`, `hero-mask-mobile-880.webp` | Alpha mask of the player and the ball |
| `water/*` | Water of the same hero picture split into layers (mist, droplets, still background, tighter player mask), same recomposed water as the hero picture; `wide` = desktop, `narrow` = below 992 px. Nothing drawn in addition |
| `/videos/cr7-entrance.mp4`, `/videos/cr7-entrance-mobile.mp4` | Kick transition into the app: AI video made with Kling AI from the hero picture, exported without watermark on the project owner's paid Kling plan (2026-12-31). Changes: speed, in-between frames, size and compression. Credited to Kling AI in the page footer and on `/credits`. Likeness and brand rights unresolved like the picture |

- Source: AI-generated with ChatGPT, supplied and approved by the project owner for **local development** (2026-12-25).
- **Public-use rights are unresolved**: likeness of a real person, kit maker logo and national team crest are visible. Resolve before
  this page is shown publicly. The page states that the picture is an AI illustration and that no endorsement is implied.
- Changes: cropped, resized (Lanczos), light sharpening. Face, pose and body are not altered. The water behind
  the player is recomposed from the picture's own mist and droplets (bright ring removed, 2026-12-31).
- The stadium behind the player is the app's own file: `../stadium-elite/CREDITS.md`.

## Competition cards (`league-<code>-1120.webp`, `league-<code>-640.webp`, 2026-12-25)

All sources are on Wikimedia Commons; licences read through the Commons API. The adapted images are shared under CC BY-SA 4.0
(the Serie A source is CC0). They are also credited in the About dialog (`src/imageCredits.js`).

| Card | Source file | Author | Licence |
|---|---|---|---|
| `pl` | `File:Anfield, 7 December 2013.jpg` | Ruaraidh Gillies | CC BY-SA 2.0 |
| `pd` | `File:2022-10-25 1 Estadio Ramón Sánchez Pizjuán (Sevilla FC).jpg` | Niels98 | CC BY-SA 4.0 |
| `bl1` | `File:Allianz Arena (Bayern Munich).jpg` | MrT HK | CC BY 2.0 |
| `sa` | `File:Inter-Como Serie A 2024-2025.jpg` | Fra Casa | CC0 1.0 |
| `fl1` | `File:Paris Saint-Germain - Manchester City FC, 22 January 2025 (102).jpg` | Like tears in rain | CC BY-SA 4.0 |
| `cl` (trophy) | `File:2010 - UEFA Champions League Trophy.jpg` | Daniel | CC BY 2.0 |
| `cl` (stadium) | `File:2021 Durand Cup Final-1.jpg` | ArnabSaha | CC BY-SA 4.0 |

- Changes: cropped to 16:9, resized, colour and light graded (dusk sky on `pl` / `pd`, blue on `sa` / `cl`, red on `bl1`), light beams
  added on `sa`, `bl1`, `cl`, red glow on `fl1`; the trophy is cut out and placed on a drawn pedestal. People are not altered.
- The licences cover the photographs only, not club names, crests, sponsor boards or the trophy design visible in them.
