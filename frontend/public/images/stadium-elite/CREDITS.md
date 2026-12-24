# Stadium Elite images — sources, licences, modifications

All source images come from Wikimedia Commons under free licences (licence, author and file page checked with the
Commons API; SHA-1 checked against the original where the original was downloaded). No watermark was present or removed.
No proprietary artwork (club / league / game promotional art) is used; the owner's reference images were visual
direction only.

## Files in this folder

| File | Size | Content |
|---|---|---|
| `stadium-night-1920.webp` / `stadium-night-768.webp` | 123 KB / 48 KB | Page background (all leagues, static) |
| `pl-scene-1760.webp` / `pl-scene-1080.webp` | 26 / 13 KB | Premier League lighting layer (purple) |
| `pl-cast-1760.webp` / `pl-cast-1080.webp` | 35 / 26 KB | Bukayo Saka |
| `pd-scene-1760.webp` / `pd-scene-1080.webp` | 29 / 15 KB | La Liga lighting layer (blaugrana vs white / gold) |
| `pd-cast-1760.webp` / `pd-cast-1080.webp` | 57 / 35 KB | Lamine Yamal + Kylian Mbappé |
| `bl1-scene-1760.webp` / `bl1-scene-1080.webp` | 23 / 13 KB | Bundesliga lighting layer (red) |
| `bl1-cast-1760.webp` / `bl1-cast-1080.webp` | 61 / 26 KB | Jamal Musiala + Harry Kane |
| `sa-scene-1760.webp` / `sa-scene-1080.webp` | 27 / 12 KB | Serie A lighting layer (blue / black) |
| `sa-cast-1760.webp` / `sa-cast-1080.webp` | 42 / 30 KB | Lautaro Martínez |
| `fl1-scene-1760.webp` / `fl1-scene-1080.webp` | 31 / 13 KB | Ligue 1 lighting layer (navy / red) |
| `fl1-cast-1760.webp` / `fl1-cast-1080.webp` | 31 / 24 KB | Ousmane Dembélé |
| `cl-scene-1760.webp` / `cl-scene-1080.webp` | 29 / 13 KB | Champions League lighting layer (royal blue / silver) |
| `cl-cast-1760.webp` / `cl-cast-1080.webp` | 85 / 45 KB | Erling Haaland + trophy + Kylian Mbappé |

Desktop layers are 1760 x 440, mobile layers 1080 x 360; the scene and cast of a league share the same frame.

## Sources

| Subject (kit) | Author | Licence | Used in | Source |
|---|---|---|---|---|
| Floodlights, Parc des Princes, Paris Saint-Germain v Manchester City, 22 Jan 2025 | Like tears in rain | CC BY-SA 4.0 | page background; blurred backdrop of every league scene | https://commons.wikimedia.org/wiki/File:Paris_Saint-Germain_-_Manchester_City_FC,_22_January_2025_(210).jpg |
| Bukayo Saka, Arsenal (club kit), 2025 — uploader marked it AI-upscaled (Gigapixel) | Chensiyuan | CC BY-SA 4.0 | Premier League | https://commons.wikimedia.org/wiki/File:1_bukayo_saka_arsenal_2025.jpg |
| Lamine Yamal, Spain (national kit), 2025 | Biso | CC BY 4.0 | La Liga | https://commons.wikimedia.org/wiki/File:Lamine_Yamal_in_2025.jpg |
| Kylian Mbappé, Real Madrid (club kit) v Málaga, 30 Aug 2026 | Jester77aa08 | CC BY-SA 4.0 | La Liga, Champions League | https://commons.wikimedia.org/wiki/File:Kylian_Mbapp%C3%A9_against_M%C3%A1laga,_match_valid_for_the_third_round_of_La_Liga_on_August_30,_2026.png |
| Jamal Musiala, Germany (national kit), 25 Jun 2026 — replaces the DFL-restricted Supercup 2022 photo (2026-12-23) | Bryan Berlin / WikiPortraits | CC BY-SA 4.0 | Bundesliga | https://commons.wikimedia.org/wiki/File:Jamal_Musiala_Ecuador_v_Germany_25_June_2026-174.jpg |
| Harry Kane, FC Bayern München (club training jacket), 6 Jan 2025 | Werner100359 | CC BY-SA 4.0 | Bundesliga | https://commons.wikimedia.org/wiki/File:FC_Red_Bull_Salzburg_gegen_Bayern_M%C3%BCnchen_(2025-01-06_Testspiel)_29.jpg |
| Lautaro Martínez, Argentina (national kit), 7 Jul 2026 | Bryan Berlin / WikiPortraits | CC BY-SA 4.0 | Serie A | https://commons.wikimedia.org/wiki/File:Lautaro_Martinez_Argentina_v_Egypt_7_July_2026-275.jpg |
| Ousmane Dembélé, France (national kit), 26 Jun 2026 | Bryan Berlin / WikiPortraits | CC BY-SA 4.0 | Ligue 1 | https://commons.wikimedia.org/wiki/File:Ousmane_Dembele_France_v_Norway_26_June_26-084.jpg |
| Erling Haaland, Manchester City (club kit), UCL RB Leipzig v Man City, 4 Oct 2023 | Steffen Prößdorf | CC BY-SA 4.0 | Champions League | https://commons.wikimedia.org/wiki/File:2023-10-04_Fu%C3%9Fball,_M%C3%A4nner,_UEFA_Champions_League,_RB_Leipzig_-_Manchester_City_FC_1DX_2718.jpg |
| UEFA Champions League trophy, FC Barcelona Museum | Daniel | CC BY 2.0 | Champions League | https://commons.wikimedia.org/wiki/File:2010_-_UEFA_Champions_League_Trophy.jpg |

Licence texts: https://creativecommons.org/licenses/by-sa/4.0/ · https://creativecommons.org/licenses/by/4.0/ ·
https://creativecommons.org/licenses/by/2.0/

## Modifications (adaptations)

- Players and trophy: cropped; background removed automatically (rembg, u2net_human_seg; isnet-general-use for the trophy);
  Musiala additionally limited to a hand-drawn outline and cleaned of neighbouring players; small mask holes filled; resized;
  contrast +7 %, shadows tinted in the league colour, coloured rim light, glow and contact shadow added, lower body faded
  into haze; composited into one layer per league.
- Stadium: cropped, resized, contrast +8 % (page background); the LED advertising band (competition / sponsor lettering)
  blurred (Gaussian 9 px) and darkened 18 % in both page-background files (2026-12-24, D-8 — the lettering was readable at
  the page edges on wide screens); in the league scenes also blurred, desaturated and tinted.
- League scenes: the blurred stadium plus generated lighting (glows, beams, light shards, particles) — the generated
  shapes are original, no logos or league marks are drawn.
- All layers converted to WebP. The league artwork contains CC BY-SA material and is shared under **CC BY-SA 4.0**.

## Attribution placement

The app shows **no** credit on the artwork, the page background or the footer. Full attribution (author, link to the
original, licence with link, where it is used, modification notice) is in the app's **About** dialog (footer button
"Giới thiệu & ghi công ảnh" / "About & image credits"), data in `src/imageCredits.js`. CC BY 2.0 / 4.0 and CC BY-SA 4.0
allow attribution "in any reasonable manner based on the medium"; none of the source files asks for a credit placed on or
next to the image. Bryan Berlin's files request the credit line "Bryan Berlin / WikiPortraits", which is used.

## Verification status (2026-12-24, Commons API)

All 10 source pages exist; author and licence above match the Commons metadata. No file carries an editorial-only /
accreditation template (the Haaland photo by Steffen Prößdorf has no DFL template). Saka is marked "AI upscaled" by its uploader.
**Unresolved (not verifiable from here):** the Mbappé PNG is an uploader-declared "own work" (provenance rests on that
declaration); Yamal, Musiala, Lautaro and Dembélé appear in national-team kits. Personal / non-commercial use does not by
itself clear personality or trademark rights.

## Restrictions (not covered by the CC licences)

- Personality rights (Commons template on the Saka, Haaland, Musiala, Lautaro Martínez and Dembélé files — re-checked
  with the Commons API 2026-12-24; applies to every identifiable person): decorative / editorial context only; never suggest that a player, club or competition endorses this app; no
  advertising use.
- No source file carries an accreditation / editorial-only restriction. The former Musiala photo (Steffen Prößdorf, DFL-Supercup
  2022, DFL note "editorial publications only") was replaced on 2026-12-23 by an unrestricted photo; do not reintroduce
  DFL-accredited photos (Commons template `User:Stepro/DFL`).
- Trademarks (club crests, kit sponsors, the trophy design, league / sponsor boards) belong to their owners; their
  appearance is incidental and implies no affiliation.
