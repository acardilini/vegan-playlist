Every song here is described in three ways: by what its lyrics say, by how its recording
sounds, and by where it sits relative to every other song. This page explains how each of
those is produced, and says plainly which parts involve AI.

## The codebooks are human work

Before anything could be coded, there had to be something to code it *with*. The taxonomy
behind this site — the themes, the species, the industries and ideologies, the kinds of advocacy, the moral framings —
was designed, tested and revised over multiple rounds until it described this music rather
than music in general. That is the part with a person's judgement in it, and everything
below depends on it.

You can read the whole vocabulary, definition by definition, on the
[Reference](/about/reference) page.

## Reading the lyrics

A large language model reads each song's lyrics and applies that codebook: it picks the
thematic codes that fit, and makes a set of judgements about how the song speaks — its
narrative perspective, its tone, how direct it is, who it seems to be addressing.

Each song shows its **most recent** coding pass. When the codebook improves and the songs
are coded again, what a song carries can change.

## Listening to the sound

The sound of each song is described by an AI model that listens to the recording itself. It
applies a second codebook, written by hand like the first, covering the mood of the music, its
intensity, its production style, its vocal delivery, its rhythm, its instruments, how it moves
from start to finish, and any non-musical audio samples in it (a speech clip, a news report,
animal sounds). It also writes a one-sentence summary of how the track sounds. The
[Reference](/about/reference) page lists every code with its definition.

Alongside that, audio-analysis software measures the things that can be measured directly: the
tempo, the loudness and an estimate of the musical key. Those are numbers taken from the
waveform, not judgements, although a key estimate in particular can be wrong.

Where a song contains audio samples, whether their details appear on its page is the curator's
decision.

## Placing songs next to each other

Each song's lyrics are turned into an *embedding* — a long list of numbers that puts songs
saying similar things near one another. That embedding is what positions a song on the
[Explore map](/explore/map?space=thematic)'s Thematic space. Its Sound space is positioned by an audio model's
reading of the recording together with the sound codes, and its Holistic space using both the
lyric reading and the audio reading. The map is a
flattened picture of whichever space you're looking at, and the "You might also like"
suggestions on a song page read from the same sources directly.

There are two of those, and they measure different things. One compares what songs *say*,
using the lyric embedding; the other compares what they *sound like*, using that audio
reading. A song can be a close match on one and nowhere near on the other, which is
usually the interesting case.

## Where the rest of the information comes from

A song's genre starts from Spotify's genre for the artist; the curator can set it by hand or
accept the genre the AI hears in the audio, and the choice is recorded. Album and release date
come from Spotify.

The mood badge on a song card is the first mood the AI hears in the recording. Languages and the
highlighted lyrics on a song page are entered by hand.

## Where AI is used

Plainly, so there is no guessing:

- **The codebooks — human.** Designed and revised by a person over multiple rounds.
- **The per-song lyric coding — AI.** A language model applies the codebook to each song.
- **The per-song sound coding — AI.** A Gemini model listens to the audio and applies the
  sound codebook, and writes the sound summary. **Tempo, loudness and key — measured** by
  software. The audio reading also places a song on the Explore map's Sound space and drives the
  "Similar sound" tab on a song page.
- **The song positions and similarity everywhere else — AI.** An embedding model reading the
  lyrics; it drives the "Similar message" tab and the Explore map's Thematic space. The
  Holistic space is positioned using both that lyric reading and the audio reading.
- **Curation — human.** Which songs are here at all, and whether a song belongs, is always
  a person's decision.

As of {{codingDate}}, each song's most recent coding pass came from {{codingModels}}. The sound
analysis dates from {{audioDate}} and came from {{audioModels}}.

## What this doesn't tell you

**Not every song has been analysed.** {{analysed}} of {{songs}} songs currently carry a
coding pass ({{analysedPct}}), and {{mapped}} appear on the Explore map. The rest are in
the collection and searchable, but have no codes yet.

**Not every song has been listened to.** {{audioAnalysed}} of {{songs}} songs have a sound
analysis ({{audioAnalysedPct}}). Some recordings could not be fetched, so those songs have no
sound description yet.

**The per-song coding is machine-generated and currently unchecked.** The codebooks were
built and refined by hand, but no one has gone through song by song to confirm that the
model applied them correctly. Human checking — and human coding — may follow.

**The sound coding is machine-generated and unchecked**, like the lyric coding. The key
estimate is the least reliable number on a song page.

**The codes describe what a song says, not whether it is any good.** Nothing here is a
rating.
