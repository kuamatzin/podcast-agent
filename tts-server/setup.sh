#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# TTS Server Setup Script
# ---------------------------------------------------------------------------
# Creates a Python virtual environment and installs all dependencies needed
# to run the Coqui XTTS v2 TTS server.
#
# Usage:
#   cd tts-server
#   chmod +x setup.sh
#   ./setup.sh
# ---------------------------------------------------------------------------

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="${SCRIPT_DIR}/venv"
REQUIREMENTS="${SCRIPT_DIR}/requirements.txt"

echo "============================================="
echo "  TTS Server Setup - Coqui XTTS v2"
echo "============================================="
echo ""

# ------------------------------------------------------------------
# 1. Check Python version
# ------------------------------------------------------------------
PYTHON=""
for candidate in python3.11 python3.10 python3; do
    if command -v "$candidate" &>/dev/null; then
        PYTHON="$candidate"
        break
    fi
done

if [ -z "$PYTHON" ]; then
    echo "ERROR: Python 3 not found. Please install Python 3.10 or 3.11."
    exit 1
fi

PY_VERSION=$("$PYTHON" --version 2>&1)
echo "Using: ${PY_VERSION}"

# ------------------------------------------------------------------
# 2. Create virtual environment
# ------------------------------------------------------------------
if [ -d "$VENV_DIR" ]; then
    echo "Virtual environment already exists at ${VENV_DIR}"
    echo "To recreate, delete it first:  rm -rf ${VENV_DIR}"
else
    echo "Creating virtual environment at ${VENV_DIR} ..."
    "$PYTHON" -m venv "$VENV_DIR"
    echo "Virtual environment created."
fi

# ------------------------------------------------------------------
# 3. Activate venv and upgrade pip
# ------------------------------------------------------------------
echo "Activating virtual environment ..."
# shellcheck disable=SC1091
source "${VENV_DIR}/bin/activate"

echo "Upgrading pip ..."
pip install --upgrade pip

# ------------------------------------------------------------------
# 4. Install requirements
# ------------------------------------------------------------------
echo ""
echo "Installing requirements from ${REQUIREMENTS} ..."
pip install -r "$REQUIREMENTS"

# ------------------------------------------------------------------
# 5. Done
# ------------------------------------------------------------------
echo ""
echo "============================================="
echo "  Setup Complete!"
echo "============================================="
echo ""
echo "The XTTS v2 model will be downloaded automatically on first run."
echo "Model files are cached in ~/.local/share/tts/ (roughly 1.8 GB)."
echo ""
echo "To start the TTS server:"
echo ""
echo "  cd ${SCRIPT_DIR}"
echo "  source venv/bin/activate"
echo "  python server.py"
echo ""
echo "The server will listen on http://localhost:5002"
echo ""
echo "GPU Support:"
echo "  - If you have an NVIDIA GPU with CUDA, ensure the CUDA toolkit is"
echo "    installed. The server auto-detects GPU availability at startup."
echo "  - For CPU-only usage, no extra setup is needed (synthesis will be slower)."
echo ""
