"""
Coqui XTTS v2 TTS Server
=========================

A lightweight Flask server that exposes the Coqui XTTS v2 text-to-speech model
via HTTP endpoints.  Designed to be consumed by the Historical Conversations CLI
TypeScript application.

Endpoints
---------
GET  /health            - Health check with device and model status.
POST /synthesize        - Synthesize speech from text, returns WAV audio bytes.
POST /compute-embedding - Pre-compute a speaker embedding from a WAV file.
"""

from __future__ import annotations

import io
import logging
import time
import threading
from pathlib import Path

import torch
import torchaudio
from flask import Flask, jsonify, request, send_file
from flask_cors import CORS

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Flask app
# ---------------------------------------------------------------------------
app = Flask(__name__)
CORS(app)

# ---------------------------------------------------------------------------
# Global model state
# ---------------------------------------------------------------------------
_model = None
_model_lock = threading.Lock()
_device: str = "cpu"
_ready: bool = False

# Pre-computed speaker embeddings cache: {path: embedding}
_embedding_cache: dict[str, object] = {}
_embedding_lock = threading.Lock()


def _detect_device() -> str:
    """Return 'cuda' if a CUDA GPU is available, otherwise 'cpu'."""
    if torch.cuda.is_available():
        logger.info("CUDA GPU detected: %s", torch.cuda.get_device_name(0))
        return "cuda"
    logger.info("No CUDA GPU detected, using CPU")
    return "cpu"


def _load_model() -> None:
    """Load the XTTS v2 model at application startup."""
    global _model, _device, _ready  # noqa: PLW0603

    _device = _detect_device()
    logger.info("Loading XTTS v2 model on device=%s ...", _device)

    try:
        from TTS.api import TTS  # type: ignore[import-untyped]

        tts = TTS(model_name="tts_models/multilingual/multi-dataset/xtts_v2")
        tts.to(_device)
        _model = tts
        _ready = True
        logger.info("XTTS v2 model loaded successfully on %s", _device)
    except Exception:
        logger.exception("Failed to load XTTS v2 model")
        _ready = False


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@app.route("/health", methods=["GET"])
def health():
    """Return server health, device, model name, and readiness."""
    return jsonify(
        {
            "status": "ok",
            "device": _device,
            "model": "xtts_v2",
            "ready": _ready,
        }
    )


@app.route("/synthesize", methods=["POST"])
def synthesize():
    """
    Synthesize speech from text using XTTS v2.

    Expects JSON body:
        text          (str)   - Text to synthesize.
        speaker_wav   (str)   - Path to speaker voice sample WAV file.
        language      (str)   - Language code, e.g. "es", "en", "fr".
        speed         (float) - Speech speed multiplier (default 1.0).
        temperature   (float) - Sampling temperature (default 0.65).

    Returns:
        WAV audio bytes with Content-Type: audio/wav
    """
    if not _ready or _model is None:
        return jsonify({"error": "Model not ready"}), 503

    data = request.get_json(silent=True)
    if data is None:
        return jsonify({"error": "Invalid JSON body"}), 400

    text = data.get("text")
    speaker_wav = data.get("speaker_wav")
    language = data.get("language", "en")
    speed = float(data.get("speed", 1.0))
    temperature = float(data.get("temperature", 0.65))

    if not text:
        return jsonify({"error": "Missing required field: text"}), 400
    if not speaker_wav:
        return jsonify({"error": "Missing required field: speaker_wav"}), 400

    # Validate speaker_wav exists
    if not Path(speaker_wav).is_file():
        return jsonify({"error": f"Speaker WAV file not found: {speaker_wav}"}), 400

    start_time = time.time()
    logger.info(
        "Synthesize request: text_len=%d, language=%s, speed=%.2f, temp=%.2f",
        len(text),
        language,
        speed,
        temperature,
    )

    try:
        with _model_lock:
            # Use the pre-computed embedding if available
            gpt_cond_latent = None
            speaker_embedding = None

            with _embedding_lock:
                cached = _embedding_cache.get(speaker_wav)
                if cached is not None:
                    gpt_cond_latent = cached["gpt_cond_latent"]
                    speaker_embedding = cached["speaker_embedding"]
                    logger.info("Using cached speaker embedding for %s", speaker_wav)

            if gpt_cond_latent is not None and speaker_embedding is not None:
                # Synthesize with pre-computed embedding
                wav = _model.synthesizer.tts(
                    text=text,
                    language_name=language,
                    gpt_cond_latent=gpt_cond_latent,
                    speaker_embedding=speaker_embedding,
                    speed=speed,
                    temperature=temperature,
                )
            else:
                # Synthesize directly from speaker WAV
                wav = _model.tts(
                    text=text,
                    speaker_wav=speaker_wav,
                    language=language,
                    speed=speed,
                )

        # Convert to WAV bytes
        wav_tensor = torch.tensor(wav).unsqueeze(0)
        buffer = io.BytesIO()
        torchaudio.save(buffer, wav_tensor, sample_rate=24000, format="wav")
        buffer.seek(0)

        elapsed = time.time() - start_time
        logger.info("Synthesis completed in %.2fs", elapsed)

        return send_file(buffer, mimetype="audio/wav", as_attachment=False)

    except Exception as exc:
        elapsed = time.time() - start_time
        logger.exception("Synthesis failed after %.2fs", elapsed)
        return jsonify({"error": str(exc)}), 500


@app.route("/compute-embedding", methods=["POST"])
def compute_embedding():
    """
    Pre-compute and cache a speaker embedding for a WAV file.

    Expects JSON body:
        speaker_wav (str) - Path to speaker voice sample WAV file.

    Returns:
        JSON with success status and embedding metadata.
    """
    if not _ready or _model is None:
        return jsonify({"error": "Model not ready"}), 503

    data = request.get_json(silent=True)
    if data is None:
        return jsonify({"error": "Invalid JSON body"}), 400

    speaker_wav = data.get("speaker_wav")
    if not speaker_wav:
        return jsonify({"error": "Missing required field: speaker_wav"}), 400

    if not Path(speaker_wav).is_file():
        return jsonify({"error": f"Speaker WAV file not found: {speaker_wav}"}), 400

    start_time = time.time()
    logger.info("Computing embedding for: %s", speaker_wav)

    try:
        with _model_lock:
            gpt_cond_latent, speaker_embedding = (
                _model.synthesizer.tts_model.get_conditioning_latents(
                    audio_path=[speaker_wav]
                )
            )

        with _embedding_lock:
            _embedding_cache[speaker_wav] = {
                "gpt_cond_latent": gpt_cond_latent,
                "speaker_embedding": speaker_embedding,
            }

        elapsed = time.time() - start_time
        logger.info("Embedding computed in %.2fs for %s", elapsed, speaker_wav)

        return jsonify(
            {
                "status": "ok",
                "speaker_wav": speaker_wav,
                "cached": True,
                "compute_time_seconds": round(elapsed, 3),
            }
        )

    except Exception as exc:
        elapsed = time.time() - start_time
        logger.exception("Embedding computation failed after %.2fs", elapsed)
        return jsonify({"error": str(exc)}), 500


# ---------------------------------------------------------------------------
# Startup
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    logger.info("Starting TTS server ...")
    _load_model()
    app.run(host="0.0.0.0", port=5002, debug=False, threaded=True)
