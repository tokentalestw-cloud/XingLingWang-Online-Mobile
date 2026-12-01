# Astral audio palette

Original procedural sound design for XingLingWang, authored in `scripts/build_astral_audio.py`. No third-party recordings or runtime audio dependencies.

The production browser loads `static/audio/astral_sfx.mp3` once on demand, decodes it once, and plays bounded voices through separate UI/battle buses. The JSON and embedded manifest must match the MP3. The leading calibration transient is never part of a playable cue; the mixer detects it to compensate for MP3 decoder delay.

Rebuild with Python, NumPy, SciPy and lameenc installed (`PYTHONPATH` may point to a build-only dependency directory):

    python scripts/build_astral_audio.py

This also updates the embedded manifest in `static/astral_audio.js`, source WAV, measurements and a listening montage in the parent directory. Keep generated files together in a release. Runtime falls back to the original WebAudio synthesis when asset loading or decoding fails. Audio never waits in the game resolution path.

Validation: `node --test tests/test_astral_audio.cjs`, `python scripts/verify_audio_studio.py`, and `python scripts/verify_orc_equipment.py --audio`. Browser tests mute the OS output and validate rendered samples; physical mobile-device listening remains a separate acceptance check.

## Background score

`star_altar_theme.mp3` is the original composition **星環祭壇・群星交鋒**, 108 BPM, twenty-four bars (53⅓ seconds). Build with `python scripts/build_astral_music.py` using the same build-only dependencies. No borrowed recordings or existing song melodies were supplied. Warm rhythmic strings, rounded low drums, felt-key arpeggios and a restrained glass lead are synthesized offline into stereo audio. Wrapped reflections and contextual encoder pre/post-roll preserve the loop boundary. The standalone listening copy is written to the parent directory without the decoder calibration transient.

`static/astral_music.js` plays through the shared sound mixer. One decoded buffer and one loop source are reused; it never changes game state or waits inside game resolution. Music is enabled only during active play after browser audio unlock, pauses when hidden/disconnected/muted, and fades under high-priority effects. Independent music on/off and volume are persisted with the existing sound preferences.
