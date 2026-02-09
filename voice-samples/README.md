# Voice Samples

This directory holds WAV voice samples used by the Coqui XTTS v2 text-to-speech
model to clone a speaker's voice characteristics.

## Required Format

| Property    | Requirement                         |
|-------------|-------------------------------------|
| Format      | WAV (uncompressed PCM)              |
| Sample rate | 16 kHz or higher (22.05 / 24 kHz recommended) |
| Channels    | Mono preferred                      |
| Duration    | 6 to 30 seconds of clean speech     |
| Content     | Clear, natural speaking voice       |

## Quality Guidelines

- Use clean recordings with minimal background noise.
- Avoid music, sound effects, or multiple speakers.
- The speaker should talk at a natural pace and volume.
- Longer samples (15-30 seconds) generally produce better voice cloning results.
- Multiple short sentences work better than a single long passage.

## File Naming Convention

Place each voice sample in this directory using the character name as the
filename:

```
voice-samples/
  emiliano-zapata.wav
  marie-curie.wav
  nikola-tesla.wav
```

The `speaker_wav` field in each character's `voice_config.json` should contain
the path to the corresponding file, e.g.:

```json
{
  "speaker_wav": "voice-samples/emiliano-zapata.wav"
}
```

## How to Obtain Voice Samples

1. **Record your own** - Use any microphone and audio software (e.g. Audacity)
   to record a sample in the required format.

2. **Public domain audio** - Some historical figures have public domain audio
   recordings available on archive.org and similar sites.

3. **Synthesized reference** - Use any existing TTS engine to create a
   reference voice sample with the desired characteristics.

## Default Fallback

If no `speaker_wav` is specified or the file is not found, the XTTS v2 model
will use its built-in default speaker voice. The quality of voice cloning
depends heavily on the reference sample, so providing a good sample is
recommended.
