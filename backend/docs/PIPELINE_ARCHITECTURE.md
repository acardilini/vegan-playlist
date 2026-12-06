# Musicology Analysis Pipeline Architecture (V2)

## 1. Overview & Theoretical Framing

The vegan musicology analysis pipeline combines **Deductive Qualitative Content Analysis** of song lyrics with **Digital Signal Processing (DSP)** of musical audio, followed by **Multi-Vector Space Modeling** and **Interactive WebGL Visualizations**.

> [!NOTE]
> **Deductive vs. Inductive Coding**:
> The operational coding pipeline performs **Deductive Content Analysis**. The underlying taxonomies and codebooks were initially derived through inductive grounded exploration of the song corpus; during operational analysis, the system applies these standardized codebooks deductively to evaluate and classify each track.

---

## 2. End-to-End Pipeline Architecture

```mermaid
flowchart TD
    %% STAGE 1: RAW INGESTION
    subgraph S1["Stage 1: Ingestion & Data Sourcing"]
        direction TB
        RawSong["Song Entry (Title, Artist, Genre)"]
        RawLyrics["Lyric Scraping & Sourcing (Genius / Lyrics API)"]
        RawVideo["Video / Audio Linking (YouTube / yt-dlp)"]
        RawSong --> RawLyrics
        RawSong --> RawVideo
    end

    %% STAGE 2: DUAL-TRACK ANALYSIS
    subgraph S2["Stage 2: Dual-Track Feature Extraction"]
        direction TB
        
        %% Track A: LLM
        subgraph TrackA["Track A: Deductive Qualitative Lyric Coding (LLM)"]
            PromptEng["Prompt Engine (Injects Codebooks & Parsimony Rules)"]
            Gemini["Google Gemini (Deductive Qualitative Content Analysis)"]
            
            Codebook1["Deductive Metadata Codebook (Perspectives, Tones, Intensity, Clarity, Focus, Emotions)"]
            Codebook2["Deductive Thematic Taxonomy (Tactics, Themes, Moral Frames, Target Species)"]
            
            Codebook1 --> PromptEng
            Codebook2 --> PromptEng
            RawLyrics --> PromptEng
            PromptEng --> Gemini
            
            GeminiOutput["Qualitative JSON (7 Metadata Enums, Thematic Arrays, 1-Sentence Liberation Summary)"]
            Gemini --> GeminiOutput
        end

        %% Track B: Audio DSP
        subgraph TrackB["Track B: Digital Signal Processing (Librosa DSP)"]
            FullAudio["Full-Length Audio Download (yt-dlp & FFmpeg MP3)"]
            DSP["Librosa Audio Analysis (Harmonic-Percussive Separation)"]
            
            FullAudio --> DSP
            RawVideo --> FullAudio
            
            DSP_RMS["RMS Energy & Spectral Centroid (Dynamics & Brightness)"]
            DSP_Chroma["Chromagram STFT & Tonnetz (Key & Harmonic Valence)"]
            DSP_Onset["Onset Envelope Variance (Rhythmic Strength & Regularity)"]
            DSP_Flat["Spectral Flatness (Acoustic Purity vs. Electric Distortion)"]
            DSP_ZCR["Zero-Crossing Rate (Vocal Friction & Speechiness)"]
            DSP_Beat["Autocorrelation Beat Tracking (Tempo BPM)"]
            
            DSP --> DSP_RMS
            DSP --> DSP_Chroma
            DSP --> DSP_Onset
            DSP --> DSP_Flat
            DSP --> DSP_ZCR
            DSP --> DSP_Beat
            
            CalibratedClassifier["Calibrated Acoustic Classifier (Signal Metrics + Genre Intelligence)"]
            DSP_RMS & DSP_Chroma & DSP_Onset & DSP_Flat & DSP_ZCR & DSP_Beat --> CalibratedClassifier
            
            AcousticOutput["Acoustic Enums (Sonic Energy, Mood, Rhythm, Acoustic Type, Vocal Delivery, Tempo BPM)"]
            CalibratedClassifier --> AcousticOutput
        end
    end

    %% STAGE 3: STORAGE & VALIDATION
    subgraph S3["Stage 3: Database Storage & Validation"]
        direction TB
        DB_Insert["PostgreSQL Ingestion (songs & song_lyric_analysis)"]
        GeminiOutput --> DB_Insert
        AcousticOutput --> DB_Insert
        
        Sanitizer["Enum Validator & Sanitizer (validate_and_sanitize_db_enums.js)"]
        DB_Insert --> Sanitizer
        Sanitizer --> VerifiedDB[("Verified PostgreSQL Database (100% Codebook Compliance)")]
    end

    %% STAGE 4: VECTOR EMBEDDING & PROJECTION
    subgraph S4["Stage 4: Multi-Vector Modeling & UMAP"]
        direction TB
        TextEmbed["Text Embeddings (768D via text-embedding-004)"]
        ThematicVec["Thematic Vector (60+D Multi-Hot Categorical Vector)"]
        AudioVec["Audio Vector (6D Continuous Signal Vector)"]
        HolisticVec["Holistic Vector (Fused & Normalized Multi-Modal Space)"]
        
        VerifiedDB --> TextEmbed
        VerifiedDB --> ThematicVec
        VerifiedDB --> AudioVec
        TextEmbed & ThematicVec & AudioVec --> HolisticVec
        
        UMAP["UMAP Dimensionality Reduction (project_and_export.py)"]
        TextEmbed --> UMAP
        ThematicVec --> UMAP
        AudioVec --> UMAP
        HolisticVec --> UMAP
        
        Coords[("PostgreSQL song_coordinates (2D & 3D Coordinates for all 4 Spaces)")]
        UMAP --> Coords
    end

    %% STAGE 5: POSTGRESQL INTEGRATION & EXPLORATION
    subgraph S5["Stage 5: PostgreSQL / API Integration & Local Prototype"]
        direction TB
        APIContract["Website Reads PostgreSQL + Mirrored backend/data/*.json (/api/analysis/explore/points)"]
        Coords --> APIContract
        VerifiedDB --> APIContract
        
        Visualizer3D["Interactive 3D Galaxy Visualizer (Three.js / WebGL)"]
        FilterMatrix["Faceted Multi-Domain Filter Matrix (By Perspective, Tone, Theme, Emotion, Tempo)"]
        AudioPlayer["Integrated Audio & Video Player (Synchronized Media Playback)"]
        
        APIContract --> Visualizer3D
        APIContract --> FilterMatrix
        APIContract --> AudioPlayer
    end
```

---

## 3. Detailed Stage Walkthrough

### Stage 1: Ingestion & Input Sourcing
- **Metadata**: Cataloged into PostgreSQL `songs` (`title`, `artist_name`, `genre`, `parent_genre`, `year`, `popularity`) and `artists` tables.
- **Lyrics**: Sourced via Genius / external scrapers, stripped of structural tags (`[Chorus]`, `[Solo]`), and stored in `song_lyrics`.
- **Media Linking**: YouTube video URLs / search queries mapped to song IDs in `youtube_videos`.

### Stage 2: Dual-Track Feature Extraction

#### Track A: Deductive Qualitative Lyric Coding (4-Specialist Concurrent Architecture)
- **Engine**: Google Gemini (`gemini-3.5-flash-lite`).
- **Concurrent Specialist Decomposition**:
  1. **Specialist 1 (Rhetorical Voice & Stance)**: Evaluates `perspective` (11), `lyrical_tone` (15), and `target_audience` (12).
  2. **Specialist 2 (Evaluative Scales & Affect)**: Evaluates `intensity` (4 tiers), `clarity` (5 tiers), `focus_amount` (4 tiers), and `emotions` (1–3 from 17 standardized categories).
  3. **Specialist 3 (Species & Industry Grounding)**: Performs dedicated entity extraction across 60 animal species and exploitation industries (`targets`), requiring verbatim quote evidence ($\le 150$ chars).
  4. **Specialist 4 (Movement Ideology & Moral Philosophy)**: Evaluates `actions` (13), `themes` (15), `tactics` (13), and `moral_frames` (19) under strict parsimony rules (1–2 codes max) with verbatim quote proof.
  - *Execution*: Specialists 1, 2, 3, and 4 fire concurrently via `Promise.all()` (~2 seconds total parallel latency).
  5. **Specialist 5 (Narrative Synthesis Editor)**: Receives the verified facts and quotes from Specialists 1–4 to craft a vivid, non-anthropocentric 1-sentence animal liberation summary ($\le 22$ words) with active verbs and zero banned words ("sacrifice", "harvest", "humane").
- **Total Pipeline Latency**: ~3 to 4 seconds per song.

#### Track B: Digital Signal Processing (Librosa)
- **Signal Ingestion**: Full-track audio download via `yt-dlp` / FFmpeg.
- **DSP Extractions**:
  - RMS Energy & Spectral Centroid $\rightarrow$ Volume dynamics & brightness.
  - Chroma STFT & Tonnetz $\rightarrow$ Major vs. minor key harmonic ratio (Valence).
  - Onset Envelope Variance $\rightarrow$ Beat strength & rhythmic regularity.
  - Spectral Flatness $\rightarrow$ Acoustic purity vs. distorted electric amplification.
  - Zero-Crossing Rate $\rightarrow$ Vocal friction & unvoiced consonants.
  - Autocorrelation Beat Tracking $\rightarrow$ Tempo BPM.
- **Calibrated Classifier**: Assigns standardized single-word enums:
  - `sonic_energy`: `EXPLOSIVE` | `ENERGETIC` | `MODERATE` | `SUBDUED`
  - `emotional_mood`: `SOMBER` | `TENSE` | `NEUTRAL` | `UPLIFTING`
  - `rhythmic_style`: `AGGRESSIVE` | `DRIVING` | `GROOVE` | `ATMOSPHERIC`
  - `acoustic_type`: `ACOUSTIC` | `HYBRID` | `ELECTRIC`
  - `vocal_delivery`: `HARSH` | `MELODIC` | `MIXED` | `RAP` | `SPOKEN` | `SAMPLE` | `INSTRUMENTAL`

### Stage 3: Database Storage & Validation
- **Tables**: `songs`, `song_lyrics`, `song_lyric_analysis`.
- **Validation Script**: `validate_and_sanitize_db_enums.js`.
- **Quality Control**: Enforces codebook enums, maps legacy aliases, validates JSONB structures, and rejects off-codebook drift.

### Stage 4: Multi-Vector Modeling & Dimensionality Reduction
- **Script**: `project_and_export.py`.
- **Vector Spaces**:
  1. *Semantic Vector (768D)*: Dense text embeddings via `text-embedding-004`.
  2. *Thematic Vector (60+D)*: Multi-hot binary vector of qualitative metadata + thematic codes.
  3. *Audio Vector (6D)*: Normalized continuous audio features (`energy`, `valence`, `danceability`, `acousticness`, `speechiness`, `tempo/200`).
  4. *Holistic Vector*: Concatenated, normalized multi-modal fusion.
- **UMAP Reductions**: 2D (`x`, `y`) and 3D (`x`, `y`, `z`) coordinates for each space, stored in `song_coordinates`.

### Stage 5: PostgreSQL Integration & Interactive Exploration
- **Integration Contract**: The website reads directly from publish-filtered PostgreSQL tables (`song_coordinates`, `song_embeddings`, `song_audio_analysis`, `song_lyric_analysis`, `word_cloud_words`, `song_word_cloud`) via `/api/analysis/explore/points` and mirrored codebooks under `backend/data/`. Any local `dashboard_prototype/vector_space.json` artifact remains strictly inside `vegan-playlist-analysis` and is never written to `vegan-playlist/frontend/` or any `public/` directory.
- **Client Features**:
  - Three.js WebGL 3D galaxy visualization with space switching.
  - Faceted multi-domain filter matrix.
  - Audio/video playback synchronized with cluster exploration.
