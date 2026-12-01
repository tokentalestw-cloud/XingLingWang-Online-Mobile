# Astral audio palette

Original procedural sound design for XingLingWang, authored in `scripts/build_astral_audio.py`. No third-party recordings or runtime audio dependencies.

The production browser loads `static/audio/astral_sfx.mp3` once on demand, decodes it once, and plays bounded voices through separate UI/battle buses. The JSON and embedded manifest must match the MP3. The leading calibration transient is never part of a playable cue; the mixer detects it to compensate for MP3 decoder delay.

Rebuild with Python, NumPy, SciPy and lameenc installed (`PYTHONPATH` may point to a build-only dependency directory):

    python scripts/build_astral_audio.py

This also updates the embedded manifest in `static/astral_audio.js`, source WAV, measurements and a listening montage in the parent directory. Keep generated files together in a release. Runtime falls back to the original WebAudio synthesis when asset loading or decoding fails. Audio never waits in the game resolution path.

Validation: `node --test tests/test_astral_audio.cjs`, `python scripts/verify_audio_studio.py`, and `python scripts/verify_orc_equipment.py --audio`. Browser tests mute the OS output and validate rendered samples; physical mobile-device listening remains a separate acceptance check.
