// ---------------------------------------------------------------------------
// TTS device
// ---------------------------------------------------------------------------

/** Device type for TTS model inference. */
export type TTSDevice = 'cuda' | 'cpu';

// ---------------------------------------------------------------------------
// TTS configuration
// ---------------------------------------------------------------------------

/** Full configuration for the Coqui XTTS v2 text-to-speech model. */
export interface TTSConfig {
  /** TTS model identifier. */
  model: 'xtts_v2';
  /** Compute device for inference. */
  device: TTSDevice;
  /** Path to the speaker voice sample WAV file. */
  speaker_wav: string;
  /** Language code for synthesis. */
  language: string;
  /** Speech speed multiplier (0.8 - 1.2). */
  speed: number;
  /** Sampling temperature (0.1 - 1.0). */
  temperature: number;
  /** Length penalty for sequence generation. */
  length_penalty: number;
  /** Repetition penalty to reduce repeated words. */
  repetition_penalty: number;
  /** Top-K sampling parameter. */
  top_k: number;
  /** Top-P (nucleus) sampling parameter. */
  top_p: number;
}

// ---------------------------------------------------------------------------
// Audio player configuration
// ---------------------------------------------------------------------------

/** Configuration for the audio playback system. */
export interface AudioPlayerConfig {
  /** Audio sample rate in Hz (e.g. 22050, 24000). */
  sample_rate: number;
  /** Number of audio channels (1 = mono, 2 = stereo). */
  channels: number;
  /** Bit depth per sample (e.g. 16, 24). */
  bit_depth: number;
  /** Audio output format. */
  format: 'wav' | 'mp3';
}

// ---------------------------------------------------------------------------
// Audio segment
// ---------------------------------------------------------------------------

/** Represents a single audio file output from TTS synthesis. */
export interface AudioSegment {
  /** Sequential index of the segment within the turn. */
  index: number;
  /** The text that was synthesized. */
  text: string;
  /** File path to the generated audio file. */
  file_path: string;
  /** Duration of the audio segment in seconds. */
  duration_seconds: number;
  /** Size of the audio file in bytes. */
  size_bytes: number;
  /** ISO-8601 timestamp of when the segment was generated. */
  created_at: string;
}
