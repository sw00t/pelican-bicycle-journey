# Fact sheet: pelican, pier to event horizon
As of 2026-12-22.

METHOD LIMIT, READ FIRST. WebFetch was blocked for every host in this session (Wikipedia, science.nasa.gov, earthsky, cnn, paris-brest-paris.org, pubs.usgs.gov all failed by network policy). So every sourced value below comes from WebSearch extracts of the cited page, not from my reading the whole page. Items marked COMPUTED are my own calculation (scipy, astropy, geographiclib). Items marked UNSOURCED were not found in a search.

## 0. Corrections that matter most
- Farthest humans: NOT Apollo 13 any more. Artemis II, 6 April 2026, 406,771 km.
- Voyager 1: it HAS passed one light-day (18 Nov 2026). It also went silent (no data) 14 Nov to 8 Dec; engineering data is back, science data is still off in the latest reports found (about 14 Dec). Do not write "still sending us science".
- PBP limit: 90 h is the usual limit, but riders may choose 80 h or 84 h starts.
- Pillars of Creation: 6,500 to 7,000 ly is the older NASA press figure. Gaia gives about 5,600 to 5,700 ly.
- "V762 Cas is 16,000 ly away, the farthest naked-eye star" is wrong (Gaia: about 2,500 ly).
- Event horizon: do not mix up 16 to 17 (event horizon), 46 (observable universe now) and 62 to 63 (all we could ever see, future limit).
- White pelican horn: a pelican in December has no horn. It grows for the breeding season.
- "Glottis exposure" is the Brown Pelican term. For the American White Pelican the literature says "yawn".

## 1. American White Pelican (Pelecanus erythrorhynchos)
| Fact | Value | Confidence |
|---|---|---|
| Foraging, one way, typical | 30 to over 90 km (satellite tags, USGS SIR 2013-5105); other studies 50 to 165 km | high |
| Foraging, longest | round trips up to 611 km from Chase Lake, North Dakota (Johnson and Sloan 1978), so about 305 km out (halved by me) | medium |
| Wingspan | 244 to 290 cm (Cornell); others up to 300 cm | high |
| Length | 127 to 165 cm (Cornell) | high |
| Mass | 4.5 to 9.0 kg (Cornell); Birds of the World 4.54 to 7.72, reportedly to 13.6 kg | high for 4.5 to 9 |
| Bill | male 290 to 390 mm, female 260 to 360 mm (Wikipedia mirror only) | medium |
| Horn | both sexes; fibrous plate on upper bill; grows just before breeding; shed about when eggs are laid (NPS) or after breeding season (Cornell) | high on growth, medium on shed date |
| Feeding | dips bill while swimming, groups drive fish to the shallows; plunge diving "only rarely observed" | high |

SAFE: "To feed its young, a white pelican commonly flies 30 to 90 km from the colony, and some round trips have been put at about 600 km."
SAFE: "It does not plunge from the air like the brown pelican. It swims, and fishes with others, herding fish toward the shore."
SAFE: "In the breeding season both sexes grow a horn on the bill. It falls off once the eggs are laid, and grows again next year."
AVOID: "never dives" (say "does not plunge dive"). "Horn" is the common word; the technical account calls it a fibrous epidermal plate.
Sources: https://pubs.usgs.gov/publication/sir20135105 ; https://sora.unm.edu/sites/default/files/journals/wilson/v090n03/p0346-p0352.pdf ; https://a100.gov.bc.ca/pub/eswp/speciesSummary.do?id=16622 ; https://www.allaboutbirds.org/guide/American_White_Pelican/id ; https://birdsoftheworld.org/bow/species/amwpel/cur/appearance ; https://www.nps.gov/articles/000/white-pelicans.htm ; https://animaldiversity.org/accounts/Pelecanus_erythrorhynchos/ ; bill length: https://wikiwand.com/en/articles/American_white_pelican

## 2. Paris-Brest-Paris and randonneuring
- Distance about 1,200 km. 90 h is the limit for most riders; 80 h (first Sunday starts) and 84 h (Monday morning starts) also exist. Confidence high.
- First run 1891 as a race, won by Charles Terront. Randonneur version since 1931. Last raced as a professional race in 1951. Now every four years, organised by the Audax Club Parisien (ACP). High.
- Last edition August 2023. Next: 21st edition, 22 to 26 August 2027, start and finish at Rambouillet. High. (Ignore one older page with 20 to 25 August.)
- Brevet card: carried by the rider and stamped at each control; a missing stamp or time, or a lost card, means the ride is not homologated. High.
- Homologation: the correct word. The ACP checks the card, certifies the ride and gives it a number, in order of receipt. (Other 1,200 km events are homologated by Les Randonneurs Mondiaux, not the ACP.) High.
SAFE: "Paris-Brest-Paris: about 1,200 km, 90 hours for most riders, first run in 1891, held every four years, next in August 2027."
SAFE: "At each control the card is stamped. When the ride is checked and certified, it is homologated."
AVOID: "the oldest bicycle race" (it is no longer a race). RUSA's claim is "the oldest bicycling event still run on a regular basis on the open road".
Sources: https://www.paris-brest-paris.org/en/rules-and-regulations-of-paris-brest-paris-randonneur/ ; https://www.paris-brest-paris.org/en/faq/ ; https://www.paris-brest-paris.org/en/ ; https://www.paris-brest-paris.org/en/about-us/ ; https://rusa.org/pages/PBP-short-history ; https://www.audax-club-parisien.com/wp-content/uploads/2024/01/Rules-for-rider-2024.pdf ; https://www.audax.uk/media/2976/lrm_regs_2023_en.pdf

## 3. Farthest two points on Earth
- Half meridian, WGS84: 20,003.93 km (COMPUTED with GeographicLib; its documentation gives the same upper limit, 20,003,931.4586 m). Half equator: 20,037.51 km (COMPUTED).
- Earth is flattened, so between exact antipodes the shortest way always runs over a pole, about 20,004 km, even for two points on the equator (COMPUTED for latitudes 0, 30, 45, 60, 90; all equal). 20,037.5 km is half the equator, but it is not the shortest path, so it is not the greatest distance.
SAFE: "About 20,000 km: go farther in any direction and you are on your way back." More exact: "about 20,004 km, by way of a pole".
Confidence high (on the reference ellipsoid; ignores hills).
Sources: https://geographiclib.sourceforge.io/2009-03/geodesic.html ; https://www.arxiv.org/pdf/1102.1215

## 4. Moon and humans
- Mean Earth-Moon distance 384,400 km, centre to centre (NASA fact sheet: semimajor axis 0.3844 million km). Range about 356,400 to 406,700 km. High.
- Artemis II: launched 1 April 2026, splashdown 10 April 2026 off San Diego (5:07 pm PDT). Crew: Reid Wiseman, Victor Glover, Christina Koch (NASA), Jeremy Hansen (CSA). It flew round the Moon and did not land. High.
- Greatest distance: 252,756 miles = 406,771 km, on 6 April 2026 about 7:02 pm EDT. FAI prints 406,770.34 km, CSA 406,773 km. The Apollo 13 record (248,655 miles, 400,171 km, April 1970) was passed at about 1:56 pm EDT the same day. No later crew found beyond it. High.
- Apollo 17 rover, December 1972: 35.7 km in total (Smithsonian; 35.744 km elsewhere); NASA NSSDC gives 35.9 km; one NASA page says 30.5 km (outlier). Farthest from the lander 7.6 km. High for "about 36 km".
SAFE: "No human has been farther from Earth than the four of Artemis II: 406,771 km, on 6 April 2026."
SAFE: "The longest drive on the Moon by a crew was Apollo 17's: about 36 km in all."
AVOID: "the longest drive on another world" (the Mars rover Opportunity passed it in 2013).
Sources: https://www.nasa.gov/news-release/nasas-artemis-ii-crew-eclipses-record-for-farthest-human-spaceflight/ ; https://www.nasa.gov/news-release/nasa-welcomes-record-setting-artemis-ii-moonfarers-back-to-earth/ ; https://www.fai.org/news/artemis-ii-benchmark-space-record ; https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html ; https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo_lrv.html ; https://sites.google.com/si.edu/apollotraverses/apollo-traverses/travelling-by-car ; https://sciencedaily.com/releases/2013/05/130517120939.htm

## 5. Saturn
- From Earth: 1,205.5 to 1,658.6 million km (NASA), average about 1.43 billion km. On 22 Dec 2026: about 1.38 billion km (COMPUTED). High.
- Main rings (C, B, A): from about 74,500 to 136,770 km from Saturn's centre, so about 62,000 km wide on each side and about 274,000 km across. High.
- Thickness: about 10 m in most places (NASA); another NASA page says "less than 100 m". Medium to high.
- Particles: almost all water ice; from smaller than a grain of sand (microns) to tens of metres; NASA also says a few "as large as mountains". High.
SAFE: "The main rings are about 274,000 km across and in most places only about 10 metres thick: ice, from dust to pieces the size of a house."
CAUTION: NASA's line that the rings reach "282,000 km from the planet" is best not used; 280,000 km or so is the full width across, and the faint E ring goes much farther.
Sources: https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturnfact.html ; https://solarsystem.nasa.gov/missions/cassini/mission/quick-facts/ ; https://pds-rings.seti.org/saturn/saturn_tables.html ; https://www.nasa.gov/wp-content/uploads/2018/03/rings-of-saturn-2018-review-chapter.pdf ; https://science.nasa.gov/mission/cassini/science/rings/

## 6. Voyager 1
- One light-day (25.902 billion km) reached 18 November 2026, 10:16:07 UTC. High.
- 22 December 2026: about 25.95 billion km from Earth (173.5 au), light time about 24 h 3 min. COMPUTED from the light-day instant plus 16.9 km/s and Earth's orbit; the same model gives 173.41 au for 11 Dec, where a published tracker gives 173.4 au (25.94 billion km). High to about 0.01 billion km.
- It stays beyond one light-day: Earth's own motion shortens the gap from late January to late April 2027, but only to about 24.02 light-hours. COMPUTED. Medium to high. From the Sun, one light-day comes about 3 or 4 February 2027.
- Speed about 17 km/s from the Sun (NASA 17.0; trackers 16.9). About 3.6 au a year. High.
- Status: data stopped 14 Nov 2026, only a carrier signal; engineering data back 8 Dec after a reset of the flight data computer; science data kept off during checks, no return date given. Two instruments (magnetometer, plasma waves) were in use before the fault. Latest report found about 14 Dec. High for that date; re-check before publishing.
- Time to cover 4.2465 ly: about 75,000 years at 17 km/s (74,900 to 75,400). NASA also prints "over 73,000 years" (using 17.3 km/s). It is not going toward Proxima. High.
SAFE: "Voyager 1, launched in 1977, is the farthest thing we have made. Since 18 November 2026 it has been more than one light-day away: a radio signal takes just over 24 hours to reach it."
SAFE: "At its speed, about 17 km each second, it would need about 75,000 years to go as far as the nearest star. It is not going that way."
AVOID: "Voyager is still doing science today."
Sources: https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/ ; https://svs.gsfc.nasa.gov/15120/ ; https://science.nasa.gov/mission/voyager/voyager-1/ ; https://science.nasa.gov/blogs/voyager/2026/12/10/nasas-voyager-1-sending-data-to-earth-again/ ; https://science.nasa.gov/mission/voyager/instruments/ ; https://earthsky.org/space/voyager-1-1-light-day-from-earth-november-17-18-2026/ ; https://imagine.gsfc.nasa.gov/features/cosmic/nearest_star_info.html

## 7. Proxima Centauri
- 4.2465 +/- 0.0003 ly (parallax 768.0665 +/- 0.0499 mas, Gaia DR3); the Gaia DR4 paper of December 2026 also uses 1.302 pc. High.
- Planets: Proxima b, at least 1.055 +/- 0.055 Earth masses, year of 11.18 days, in the habitable zone (confirmed). Proxima d, at least 0.26 Earth masses (reported as confirmed in 2025, one abstract says "tentative" for part of the data). Proxima c is doubtful. Gaia DR4 (Dec 2026) reports only a tentative signal, period 5.8 +/- 2.0 years.
SAFE: "Proxima Centauri, 4.25 light years: the nearest star after the Sun. It has at least one planet, about as heavy as Earth or more, with a year of 11 days."
AVOID: "habitable planet" or "Earth-like".
Sources: https://arxiv.org/pdf/2507.21751 ; https://www.aanda.org/articles/aa/abs/2025/08/aa53728-25/aa53728-25.html ; https://arxiv.org/pdf/2612.03619

## 8. Pillars of Creation, Eagle Nebula (M16)
- Modern distance: cluster NGC 6611 at 1,706 +/- 8 pc (Gaia EDR3, Stoop et al. 2023) = 5,560 ly; also quoted 1,740 +/- 130 pc = 5,700 +/- 400 ly. NASA pages still print 6,500 or 7,000 ly. High for "about 5,700".
- Tallest pillar: about 4 ly (NASA caption); "about 5 ly" (Hubble 2014) or "4 to 5 ly" for the group. Those use the older distance; scaled to 5,700 ly the 4 ly becomes about 3.3 to 3.5 ly (my scaling). Medium.
- 9.5 ly is the Stellar Spire, another pillar in the same nebula. Do not use it here.
SAFE: "The Pillars of Creation, about 5,700 light years away. The tallest is some 4 light years long, about as far as from the Sun to the nearest star."
Sources: https://arxiv.org/abs/2207.08452 ; https://www.aanda.org/articles/aa/full_html/2023/02/aa44511-22/T3.html ; https://en.wikipedia.org/wiki/Eagle_Nebula ; https://svs.gsfc.nasa.gov/31007/ ; https://science.nasa.gov/asset/hubble/gas-pillars-in-the-eagle-nebula-m16-pillars-of-creation-in-a-star-forming-region ; https://esahubble.org/images/heic0506b/

## 9. Milky Way and the naked-eye circle
- Stellar disc: about 100,000 ly across (NASA, textbooks). It has no sharp edge; some studies trace disc stars to 150,000 to 200,000 ly across. A 2026 study puts the edge of the star-forming disc near 40,000 ly from the centre. High for "about 100,000, with a ragged edge".
- Sun to centre: 8,178 +/- 13 +/- 22 pc (GRAVITY 2019) = 26,700 ly. High.
- Naked-eye stars: most are hundreds of ly away. Farthest usual candidates: Eta Carinae about 7,500 ly; Rho Cassiopeiae 2.5 to 3.1 kpc = 8,200 to 10,100 ly (its Gaia values are unreliable and disagree); P Cygni about 5,200 ly.
- Safe radius: 10,000 ly, with "almost". Older claims of 12,000 to 16,000 ly (S Carinae, Phi Cas, V762 Cas) rest on poor or untraceable distances. Medium to high.
SAFE: "Almost every star you have ever picked out without a telescope lies inside this circle, 10,000 light years in radius. Most are much nearer: hundreds of light years."
AVOID: "every star": rare novae and supernovae (SN 1987A, in another galaxy) are exceptions, and the glow of the Milky Way band is light from stars much farther away, too faint to see one by one. (Those two caveats are UNSOURCED general knowledge.)
Sources: https://imagine.gsfc.nasa.gov/features/cosmic/milkyway_info.html ; https://arxiv.org/abs/1904.05721 ; https://sciencedaily.com/releases/2026/04/260428045553.htm ; https://openstax.org/books/astronomy/pages/18-1-a-stellar-census ; https://arxiv.org/pdf/2408.02756 (Rho Cas) ; https://arxiv.org/pdf/2103.07922 (Eta Car) ; https://arxiv.org/pdf/2204.00372 (P Cyg) ; https://en.wikipedia.org/wiki/V762_Cassiopeiae

## 10. Andromeda (M31)
- About 2.5 million ly (HST Cepheids, distance good to under 2 percent, Li et al. 2021). High.
- "The farthest thing most people can see with the naked eye": supported. NASA APOD: "the most distant object easily visible to the unaided eye". Keen observers in very dark places report M33 and even M83 (about 15 million ly); GRB 080319B was briefly at magnitude 5.8 in 2008 from about 7.5 billion ly.
SAFE: "Andromeda, 2.5 million light years: the farthest thing most people can ever see with their own eyes alone."
AVOID: "the farthest thing visible to the naked eye" without "most people" or "easily".
Sources: https://arxiv.org/abs/2107.08029 ; https://science.nasa.gov/image-article/apod-2023-march-22-m31-the-andromeda-galaxy/ ; https://skyandtelescope.org/observing/how-to-see-the-farthest-thing-you-can-see/ ; https://en.wikipedia.org/wiki/GRB_080319B

## 11. Cosmic web
- Filaments: typically 50 to 100 Mpc long = 160 to 330 million ly, a few Mpc thick (2025 review); NASA: "hundreds of millions of light-years long". Depends on definition. Medium.
- Voids: roughly 10 to 100 Mpc, up to about 150 = 30 to 500 million ly across. Medium.
- Sloan Great Wall: about 1 billion ly away (z about 0.07 to 0.08), 1.37 billion ly long (Gott et al. 2005). Another analysis gives about 450 Mpc, about 1.5 billion ly. Some say it is a chance line of three structures, not one bound object. High for the published numbers.
SAFE: "Galaxies lie along threads hundreds of millions of light years long, round voids almost as wide. One such wall, the Sloan Great Wall, is about a billion light years away and was measured at 1.37 billion light years long."
AVOID: "the largest structure known" (outdated).
Sources: https://arxiv.org/pdf/2503.20912 ; https://science.nasa.gov/image-detail/the-cosmic-web-artists-impression/ ; https://roman.gsfc.nasa.gov/science/Astro2020/PisaniAlice.pdf ; https://arxiv.org/abs/astro-ph/0310571 ; https://academic.oup.com/mnras/article/429/4/2910/1008743

## 12. Cosmic event horizon
| Source | Event horizon now | Observable radius now |
|---|---|---|
| Your integral, H0 67.4, Om 0.315 | 16.68 Gly | |
| My independent integral, same values, radiation included | 16.68 +/- 0.19 Gly (Planck errors) | 46.1 Gly |
| Re Fiorentin and Re Fiorentin (2023, arXiv 2507.09322) | 16.59 +/- 0.18 Gly | |
| Ord 2021 (arXiv 2104.01191), "affectable universe" | 16.5 Gly | 46.4 Gly |
| Davis and Lineweaver 2004 (Om 0.3, H0 70) | redshift about 1.8 (mine for those values: 15.9 Gly, z 1.81) | about 46 Gly |
- CONFIRMED: your 16.68 is right. Print "about 16.7" (or "between 16 and 17") billion light years. High, within the standard model. With H0 = 73 it would be about 15.3.
- Share beyond reach: (16.7/46.5)^3 = 4.6 percent inside, 95.4 percent outside. Using 16.68/46.13: 4.7 and 95.3. Ord: "less than 5 percent" of the galaxies we can observe could ever be affected by us. Popular figures of 94 percent (Siegel, 18 Gly) and 97 percent use other cut-offs. Print "about 95 percent" or "19 in 20".
SAFE, lay sentence: "Light that leaves Earth today, even if it travels for ever, will never reach anything that is now farther away than about 16.7 billion light years, because the space between grows too fast."
SAFE: "We can see out to about 46 billion light years. About 95 percent of that volume, and so about 19 in 20 of its galaxies, is already beyond our reach for ever."
HONEST FOOTNOTE: "if dark energy stays constant". DESI hints (about 2 to 4 sigma) that it may be changing; a July 2026 DESI result agrees with the constant. Not settled.
AVOID: "the edge of the universe"; "galaxies there move faster than light, so we cannot see them" (we do see many galaxies beyond the event horizon, by old light); and mixing with the Hubble radius (about 14.5 Gly).
Sources: https://arxiv.org/abs/2507.09322 ; https://arxiv.org/abs/2104.01191 ; https://arxiv.org/abs/astro-ph/0310808 ; https://arxiv.org/abs/1807.06209 (H0 67.4 +/- 0.5, Om 0.315 +/- 0.007) ; https://bigthink.com/starts-with-a-bang/how-quickly-universe-disappearing/ ; https://www.desi.lbl.gov/2026/07/30/new-desi-dr2-lyman-alpha-results-shed-light-on-dark-energy/

## 13. Gears and logs
- 27-speed (3 chainrings x 9 sprockets) is a real, common setup, typical of the 1990s and 2000s and still sold (Shimano FC-MT210-3 is a 3x9 crankset). High. "Standard" here means common, not a written norm. In use, several of the 27 ratios nearly repeat (UNSOURCED, general knowledge).
- 1 light year = 9,460,730,472,580,800 m exactly (Julian year x speed of light), log10 = 15.9759. 1 light-day = 2.59020683712e13 m.
- If gear 1 = 1 m (10^0), gear 27 = 10^26 m. The event horizon is 10^26.20 m: it lies just past the 27th gear, before a 28th. COMPUTED.

| Stop | metres | log10 |
|---|---|---|
| PBP 1,200 km | 1.200e6 | 6.079 |
| Half meridian | 2.0004e7 | 7.301 |
| Moon, mean | 3.844e8 | 8.585 |
| Artemis II maximum | 4.0677e8 | 8.609 |
| Saturn, mean | 1.43e12 | 12.155 |
| Voyager 1, 22 Dec 2026 | 2.5955e13 | 13.414 |
| 1 light year | 9.4607e15 | 15.976 |
| Proxima, 4.2465 ly | 4.0175e16 | 16.604 |
| Eagle Nebula, 5,700 ly | 5.3926e19 | 19.732 |
| Naked-eye circle, 10,000 ly | 9.4607e19 | 19.976 |
| Galactic centre, 26,700 ly | 2.526e20 | 20.402 |
| Milky Way disc across, 100,000 ly | 9.4607e20 | 20.976 |
| Andromeda, 2.5 million ly | 2.3652e22 | 22.374 |
| Sloan Great Wall, 1 billion ly | 9.4607e24 | 24.976 |
| Event horizon, 16.7 billion ly | 1.580e26 | 26.199 |
| Observable universe, 46.1 billion ly | 4.361e26 | 26.640 |
Sources: https://www.materiel-velo.com/gb/1865361-shimano-alivio-fc-mt210-3-triple-chainring-3x9.html ; https://www.bikeradar.com/news/shimano-9-speed-mtb-drivetrains-gain-features

## 14. Bird head and pelican yawn
- SAFE: "When the body moves, reflexes driven by the inner ear and the eyes turn the bird's neck and eyes the other way, so its head, and what it sees, stays still." Names: vestibulocollic reflex (inner ear to neck), vestibulo-ocular reflex (inner ear to eyes), optocollic reflex (sight to neck). High as a general statement; the studies are mostly on pigeons, not pelicans.
- Pouch stretching. American White Pelican: "Yawn" (Schaller 1964): open bill pointed at the sky, sides of the lower bill flexed, pouch stretched; function listed as unknown; similar to the Brown Pelican's "Bill Throw". Brown Pelican (Schreiber 1977): "Glottis Exposure" (head drawn back on the shoulders, bill open, throat pressed up through the pouch) and "Bill Throw" (part-open bill thrust up, pouch taut). High.
- SAFE: "Ornithologists call it a yawn. It stretches the pouch. Nobody is sure what it is for."
- FALSE: "pelicans push their spine out of the mouth to cool down". It is the throat and neck pressed against the pouch. Pelicans cool by fluttering the pouch.
Sources: https://birdsoftheworld.org/bow/species/amwpel/cur/behavior ; https://birdsoftheworld.org/bow/species/brnpel/cur/behavior ; https://sora.unm.edu/node/147 ; https://fullfact.org/online/pelican-spine-cool-down/ ; https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2017.00551/full ; https://pmc.ncbi.nlm.nih.gov/articles/PMC3075286
