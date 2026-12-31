# Stadium Elite images — sources, licences, modifications

Two kinds of images: the **page background** comes from Wikimedia Commons (free licence, checked with the Commons API); the
six **league hero images are AI-generated illustrations** supplied and approved by the project owner (2026-12-31).

## Files in this folder

| File | Size | Content |
|---|---|---|
| `stadium-floodlights-2400.webp` / `stadium-floodlights-768.webp` | 115 KB / 32 KB | Page background (all leagues, static; since 2026-12-25) |
| `<league>-hero-1920.webp` / `<league>-hero-1620.webp` | 45-66 KB | League hero, desktop 1920 x 440 / mobile 1620 x 540 (own crop) |
| `<league>-trophy.webp` | 6-12 KB | Real trophy, cut out, transparent, 144 px high; shown at 36 / 24 px after the league name |

## League hero images (AI-generated, not photographs)

| Prefix | Competition | Person shown |
|---|---|---|
| `pl` | Premier League | Bukayo Saka |
| `pd` | La Liga | Lamine Yamal |
| `bl1` | Bundesliga | Harry Kane |
| `sa` | Serie A | Lautaro Martínez |
| `fl1` | Ligue 1 | Ousmane Dembélé |
| `cl` | Champions League | Kylian Mbappé |

- Changes: cropped, resized (Lanczos), the dark left edge extended and softened so that it blends into the panel, the dark left background brightened (desktop only), WebP. Face, body,
  kit and colours are not altered. The generator used is not recorded in the files.
- Desktop (2026-12-31): the player is only moved and scaled uniformly; the stadium on the right is a mirrored copy of the background on the
  left of the same image. Champions League (desktop and mobile): the AI-drawn trophy behind the player is
  replaced by stadium background from the same image.
- Repair (2027-01-01, desktop only): `bl1` the source picture ends at the wrist of the right-hand arm, so the missing hand is the mirrored other hand from the same picture;
  `pd` the cut-off flag keeps a clean edge; `cl` the shoulder outline is restored from the source.
- **Public-use rights are unresolved**: likeness of real people, kits, club crests, and sponsor logos are visible.
  No free licence is claimed. The app says that they are AI illustrations and that no endorsement is implied (About dialog, `/credits`).
- They replaced the composites made from Commons photos (2026-12-23), which are in the git history up to `45a5a2e`.

## Sources

| Subject (kit) | Author | Licence | Used in | Source |
|---|---|---|---|---|
| Salt Lake Stadium (Vivekananda Yuba Bharati Krirangan), Kolkata — 2021 Durand Cup Final, 3 Oct 2021 | ArnabSaha | CC BY-SA 4.0 | page background (since 2026-12-25) | https://commons.wikimedia.org/wiki/File:2021_Durand_Cup_Final-1.jpg |
| UEFA Champions League trophy, FC Barcelona Museum | Daniel | CC BY 2.0 | landing page card (`../landing/`), Champions League title (small image) | https://commons.wikimedia.org/wiki/File:2010_-_UEFA_Champions_League_Trophy.jpg |
| Premier League trophy, 2013/14 (cut out, regraded, ribbons tinted purple and lettering softened, reduced) | Espandero | CC BY-SA 4.0 | Premier League title (small image) | https://commons.wikimedia.org/wiki/File:Troph%C3%A9e_Premier_League_13-14.jpg |
| La Liga trophy, FC Barcelona Museum | David Jones | CC BY 2.0 | La Liga title (small image) | https://www.flickr.com/photos/45457437@N00/20251522109 |
| Bundesliga Meisterschale, Singapore 2023 | Pangalau | CC BY-SA 4.0 | Bundesliga title (small image) | https://commons.wikimedia.org/wiki/File:Trophy_of_Fu%C3%9Fball-Bundesliga_in_Singapore,_2023.jpg |
| Serie A trophy, 2012/13 | pablocanateam | **CC BY-NC 2.0 (non-commercial only)** | Serie A title (small image) | https://www.flickr.com/photos/25896590@N04/9501330189 |
| Ligue 1 trophy since 2024/25 (Mathias Kiss / Christofle) | Ligue 1 (LFP), official picture | **No free licence, rights unresolved** | Ligue 1 title (small image) | https://ligue1.com/fr/articles/l1_article_1031-un-nouveau-trophee-pour-le-champion-de-france |

Licence texts: https://creativecommons.org/licenses/by-sa/4.0/ · https://creativecommons.org/licenses/by/4.0/ ·
https://creativecommons.org/licenses/by/2.0/

## Modifications (adaptations)

- Page background (Salt Lake Stadium, 2026-12-25): advertising boards, supporters' banners / flags and the big screen
  blurred (Gaussian 14 px on the 4032 px original); resized to 2400 x 1081 (full frame) and cropped to a 3 : 4 portrait
  around the left floodlight bank for mobile (768 x 1024); night colour grade (22 % of the original colour kept, split tone
  midnight navy / steel blue / ice, turf tinted dark teal, lower half darkened progressively); floodlight glow added. A
  48 x 22 / 18 x 24 px preview of the same graded image is embedded in the CSS (first paint).
- Converted to WebP. The page background is an adaptation of CC BY-SA material and is shared under **CC BY-SA 4.0**.

## Attribution placement

The app shows **no** credit on the artwork, the page background or the footer. Full attribution (author, link to the
original, licence with link, where it is used, modification notice) is in the app's **About** dialog (footer button
"Giới thiệu & ghi công ảnh" / "About & image credits"), data in `src/imageCredits.js`. CC BY 2.0 / 4.0 and CC BY-SA 4.0
allow attribution "in any reasonable manner based on the medium"; none of the source files asks for a credit placed on or
next to the image.

## Verification status (Commons API, 2026-12-25)

Background photo: own work of the uploader, CC BY-SA 4.0, no restriction template, SHA-1 of the downloaded original matches Commons.

## Restrictions

- Personality rights of every person shown: decorative / editorial context only; never suggest that a player, club or competition endorses
  this app; no advertising use.
- Trademarks (club crests, kit sponsors, the trophy design) belong to their owners; their appearance implies no affiliation.
