---
title: Who gets named?
subtitle: From cows and dogs to whales, labs, zoos, and fur — who actually shows up in vegan music, and how that choice shapes the song.
order: 3
---
@opening songs=34,25,66,246,114,264,73,65

Most people probably assume vegan songs are mostly about eating plants, animal rights slogans, or anger about slaughterhouses. Look closely at who actually shows up in the lyrics, though, and a much wider world opens up — {{n_codes animal}} different animal groups and {{n_codes industry}} industries stretching across factory farms, labs, oceans, forests, circuses, and the fur and leather trade.

To map that out, we looked at every specific animal and industry named across the {{n_total targets}} published songs with coded lyrics.

@chart world-treemap

Unsurprisingly, industrialized farming and slaughter appear most often ({{pct_world agriculture}} of coded songs), yet plenty of tracks look beyond factory farms and slaughterhouses — into hunting, zoos, and entertainment ({{pct_world entertainment}}), animal testing and laboratories ({{pct_world testing}}), and fur, leather, and wool ({{pct_world materials}}). The animals named mirror that mix: farmed animals ({{pct_world farmed}}), companion dogs and cats ({{pct_world companions}}), wild land animals from mice and primates to bears and foxes ({{pct_world wild_land}}), and ocean life from fish to whales ({{pct_world ocean}}).

@songs
34 | Cats, rabbits, and primates inside testing labs.
25 | Bears, circuses, and rodeos outside factory farms.
66 | Primates, fur, hunting, and vivisection in one song.

When a song names a particular animal, it usually points straight to what happens to them. **Cows** show up most often alongside dairy farming ({{n_pair cows dairy_farming}} songs), even more than slaughterhouses ({{n_pair cows slaughterhouses}}). **Dogs** — the second most mentioned animal in the catalogue — turn up most alongside vivisection ({{n_pair dogs vivisection}} songs), blood sports ({{n_pair dogs blood_sports}}), and hunting ({{n_pair dogs hunting}}). Vivisection brings several different animals together — dogs, primates, mice and rats, and rabbits — while whales and dolphins tie straight into whaling ({{n_pair whales_dolphins whaling}} songs).

@chart bipartite-flow presets=dogs,cows,vivisection,whales_dolphins

@songs
246 | Cows, chickens, pigs, and slaughterhouses.
114 | Dogs and rabbits inside vivisection and cosmetic testing.
264 | Whales and whaling out on the open ocean.

Different musical scenes also notice different parts of this world. **Hip-hop** and **pop** tend to put specific animals front and centre — cows, pigs, chickens, dairy, zoos, and whales — whereas **metal** focuses almost entirely on the industries themselves, like pharmaceutical testing and mass slaughter, with only minks and furbearers appearing near the top.

@chart genre-signature min_genre_n=30

@songs
73 | Hip-hop naming cows, pigs, dairy farming, and zoos.
329 | Spoken word giving centre stage to turkeys.
213 | Metal stepping outside farming to whales and whaling.

That genre split hints at something deeper: focusing a song on *who* the animals are, versus focusing on the *industry* around them, changes the feel and message of the whole track. Songs naming only specific animals ({{n_focus animal_only}} songs) lean much more on compassion ({{pct_focus animal_only emotions COMPASSION}} vs. {{pct_focus industry_only emotions COMPASSION}}), personal stories ({{pct_focus animal_only perspective STORYTELLER}} vs. {{pct_focus industry_only perspective STORYTELLER}}), care ethics ({{pct_focus animal_only moral_frames care_ethics}} vs. {{pct_focus industry_only moral_frames care_ethics}}), and clean singing ({{pct_focus animal_only vocal_style CLEAN_MELODIC}}).

Turn instead to songs naming only industries ({{n_focus industry_only}} songs) and the mood swings hard the other way: outrage climbs from {{pct_focus animal_only emotions OUTRAGE}} to {{pct_focus industry_only emotions OUTRAGE}}, indictment rises from {{pct_focus animal_only lyrical_tone INDICTMENT}} to {{pct_focus industry_only lyrical_tone INDICTMENT}}, and growled or screamed vocals triple from {{pct_focus animal_only vocal_style HARSH_SCREAMED_GROWL}} to {{pct_focus industry_only vocal_style HARSH_SCREAMED_GROWL}} — with songs that name both animals and industries ({{n_focus both}} songs) bridging the middle.

@chart focus-shift

@songs
65 | Animal-focused: dogs and birds, clean singing, compassion and care.
28 | Names cows and turkeys directly alongside mass slaughter.
79 | Industry-focused: mass slaughter and blood sports, growled outrage.

This is a snapshot of the {{n_total targets}} curated songs here with coded lyrics — and, where vocal sound appears, the {{n_overlap}} tracks that also have a sound analysis. Smaller genres are left out of the genre comparison. Because one song can name several animals and industries together, these worlds constantly overlap — showing both how wide the map reaches, and how much shifts when a song puts a creature or a system at the centre.

@closing browse=targets:cows label="Explore songs naming specific animals"
