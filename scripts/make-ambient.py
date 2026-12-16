#!/usr/bin/env python3
"""Procedural offline ambient loops for Focus World.

Generates three original, fully synthetic ambient beds for the Focus World
plugin, with no network access, no recorded samples and no external assets:

    ambient-rain.wav    steady gentle rain: fine high-band hiss, soft mid
                        patter, a low body and sparse soft drops
    ambient-breeze.wav  forest breeze: low/mid wind swells driven by slow
                        gusts plus granular leaf rustle and a few leaf ticks
    ambient-stream.wav  babbling stream: mid/high filtered water noise with
                        gentle burbling modulation and many small chirping
                        bubbles / blips / plops

Format of every file: mono, 16-bit PCM WAV, 22050 Hz, 10.0 s (441 044 bytes).

Design notes
------------
* Seamless loop by construction.  Every continuous layer is synthesised
  directly in the frequency domain over exactly one loop period (circular
  convolution), all amplitude envelopes are built from band-limited periodic
  noise, and every transient event is added with wrap-around indexing modulo
  the loop length.  The result is therefore exactly periodic: there is no
  crossfade, no repeated fragment and no cut at the loop point.
* Levels.  Each mix is high-passed by construction (no DC / subsonic rumble),
  normalised to a gentle target RMS in [-22, -18] dBFS, and kept below a
  conservative digital peak ceiling (< 1.0) so a client can mix it at the
  default 0.35 volume without clipping.
* Determinism.  Each track uses a fixed, seeded numpy Generator, so running
  this script again reproduces byte-identical files on the same platform.
* Dither.  A deterministic TPDF dither of +/-1 LSB is added before 16-bit
  quantisation.  It is inaudible at -93 dBFS and does not affect the loop.

Usage
-----
    python make-ambient.py                 # generate into ../assets, then verify
    python make-ambient.py --out-dir DIR   # generate elsewhere
    python make-ambient.py --check-only    # verify the existing files only

Requires only Python 3 standard library + numpy.
"""

from __future__ import annotations

import argparse
import hashlib
import math
import struct
import sys
import wave
from pathlib import Path
from typing import Callable

import numpy as np

# --------------------------------------------------------------------------
# Format constants and per-track settings
# --------------------------------------------------------------------------

SAMPLE_RATE = 22050
DURATION_S = 10.0
N_SAMPLES = int(round(SAMPLE_RATE * DURATION_S))  # 220 500 samples

#: Output file name, RNG seed and target full-scale RMS (dBFS) per track.
TRACK_SPECS: dict[str, dict[str, object]] = {
    "rain": {"file": "ambient-rain.wav", "seed": 20261216, "rms_dbfs": -21.0},
    "breeze": {"file": "ambient-breeze.wav", "seed": 20261217, "rms_dbfs": -21.0},
    "stream": {"file": "ambient-stream.wav", "seed": 20261218, "rms_dbfs": -20.5},
}

MAX_FILE_BYTES = int(1.5 * 1024 * 1024)  # Host asset limit is 4 MiB; spec limit 1.5 MiB
TARGET_BYTES_LO = 320 * 1024  # "roughly 320-530 KB" design target (KiB)
TARGET_BYTES_HI = 530 * 1024
RMS_BAND_DBFS = (-22.0, -18.0)
PEAK_CEILING = 0.92  # linear full-scale; safety limiter asymptote
LIMITER_KNEE = 0.72
SILENCE_THRESHOLD_DBFS = -45.0
MAX_SILENCE_GAP_S = 0.3


# --------------------------------------------------------------------------
# Circular DSP helpers
# --------------------------------------------------------------------------

def _freqs(n: int) -> np.ndarray:
    """FFT bin frequencies (Hz) for an n-sample buffer at SAMPLE_RATE."""
    return np.fft.rfftfreq(n, d=1.0 / SAMPLE_RATE)


def _safe_freq(f: np.ndarray) -> np.ndarray:
    """Avoid log/division issues at f = 0."""
    return np.maximum(f, 1e-6)


def lp_gain(f: np.ndarray, cutoff_hz: float, order: int = 2) -> np.ndarray:
    """Magnitude response of a Butterworth-style low-pass filter."""
    return 1.0 / np.sqrt(1.0 + (_safe_freq(f) / cutoff_hz) ** (2 * order))


def hp_gain(f: np.ndarray, cutoff_hz: float, order: int = 2) -> np.ndarray:
    """Magnitude response of a Butterworth-style high-pass filter."""
    r = (_safe_freq(f) / cutoff_hz) ** order
    return r / np.sqrt(1.0 + r * r)


def bump_gain(f: np.ndarray, center_hz: float, sigma_hz: float, amount: float) -> np.ndarray:
    """A broad, bell-shaped boost on top of a flat baseline (1 + amount * gauss)."""
    return 1.0 + amount * np.exp(-0.5 * ((f - center_hz) / sigma_hz) ** 2)


def shaped_noise(
    rng: np.random.Generator,
    n: int,
    gain: Callable[[np.ndarray], np.ndarray] | np.ndarray,
) -> np.ndarray:
    """Gaussian noise coloured in the frequency domain, normalised to unit RMS.

    Because the colouring is a multiplication of the rfft of an n-sample white
    noise vector, the returned sequence is the periodic steady state of that
    filter: sample n-1 flows into sample 0 exactly as any two interior samples
    are related.  That is what makes the loops seamless without a crossfade.

    `gain` is either a precomputed magnitude array (one value per rfft bin of
    an n-sample buffer, as built by lp_gain/hp_gain/bump_gain) or a callable
    taking the bin frequencies and returning such an array.
    """
    white = rng.standard_normal(n)
    freqs = _freqs(n)
    magnitudes = gain(freqs) if callable(gain) else np.asarray(gain, dtype=np.float64)
    spectrum = np.fft.rfft(white) * magnitudes
    spectrum[0] = 0.0  # no DC
    x = np.fft.irfft(spectrum, n=n)
    rms = float(np.sqrt(np.mean(x * x)))
    return x / max(rms, 1e-12)


def swell(
    rng: np.random.Generator,
    n: int,
    cutoff_hz: float,
    depth: float,
    order: int = 2,
) -> np.ndarray:
    """Smooth, strictly positive periodic envelope with mean 1.

    A low-passed noise curve (unit RMS) is exponentiated: depth controls the
    typical swing (about exp(+/-depth)), cutoff_hz controls how slowly it
    moves.  Since the underlying curve is circular, the envelope loops exactly.
    """
    curve = shaped_noise(rng, n, lambda f: lp_gain(f, cutoff_hz, order))
    env = np.exp(depth * curve)
    return env / float(np.mean(env))


def _unit(x: np.ndarray) -> np.ndarray:
    """Scale an array to unit RMS."""
    rms = float(np.sqrt(np.mean(x * x)))
    return x / max(rms, 1e-12)


def _stratified_times(
    rng: np.random.Generator,
    n: int,
    count: int,
    *,
    jitter: float = 1.0,
    offset: float = 0.0,
) -> list[int]:
    """Return `count` event onsets (samples), one jittered inside each equal bin.

    Stratification spreads sparse events evenly over the loop while keeping
    their positions random; events shifted past the end wrap around via modulo
    indexing when they are added to the buffer.
    """
    times: list[int] = []
    width = n / count
    for i in range(count):
        center = (i + 0.5 + offset) * width
        start = center + rng.uniform(-0.5, 0.5) * jitter * width
        times.append(int(round(start)) % n)
    return times


def _add_wrapped(buf: np.ndarray, start: int, event: np.ndarray) -> None:
    """Add an event into `buf` at sample `start`, wrapping around the loop."""
    n = buf.size
    if event.size > n:
        raise ValueError("event longer than the loop buffer")
    idx = (start + np.arange(event.size)) % n
    np.add.at(buf, idx, event)


def _bubble_event(
    f_start: float,
    f_end: float,
    decay_s: float,
    *,
    attack_s: float,
    harmonic: float = 0.12,
    cycles: float = 7.0,
) -> np.ndarray:
    """A water-drop / bubble "plip": a damped sine with a gliding pitch.

    Instantaneous frequency moves exponentially from f_start to f_end with a
    time constant of 0.85 * decay, while amplitude rises quickly (attack) and
    decays.  f_end > f_start gives the rising chirp of a bursting bubble;
    f_end < f_start gives a falling "glug".  The event ends exactly at zero.
    """
    count = max(24, int(round(cycles * decay_s * SAMPLE_RATE)))
    t = np.arange(count, dtype=np.float64) / SAMPLE_RATE
    duration = t[-1]
    glide = max(1e-4, 0.85 * decay_s)
    phase = 2.0 * np.pi * (f_end * t + (f_start - f_end) * glide * (1.0 - np.exp(-t / glide)))
    carrier = np.sin(phase) + harmonic * np.sin(2.0 * phase + 0.4)
    env = (1.0 - np.exp(-t / attack_s)) * np.exp(-t / decay_s)
    tail = 1.5 * decay_s  # raised-cosine fade so the last sample is exactly 0
    env *= 0.5 - 0.5 * np.cos(np.pi * np.clip((duration - t) / tail, 0.0, 1.0))
    event = carrier * env
    return event / float(np.max(np.abs(event)))


def _tick_event(rng: np.random.Generator, center_hz: float, decay_s: float, *, cycles: float = 5.5) -> np.ndarray:
    """A very short band-limited noise burst (rain splatter / leaf tick).

    Peak-normalised, exactly zero at both ends, and band-passed around
    center_hz so it reads as a soft click rather than a full-band snap.
    """
    count = max(16, int(round(cycles * decay_s * SAMPLE_RATE)))
    t = np.arange(count, dtype=np.float64) / SAMPLE_RATE
    duration = t[-1]
    noise = shaped_noise(
        rng,
        count,
        lambda f: hp_gain(f, center_hz * 0.5, 2) * lp_gain(f, center_hz * 1.6, 2),
    )
    env = (1.0 - np.exp(-t / 0.0005)) * np.exp(-t / decay_s)
    tail = 1.6 * decay_s
    env *= 0.5 - 0.5 * np.cos(np.pi * np.clip((duration - t) / tail, 0.0, 1.0))
    event = noise * env
    return event / float(np.max(np.abs(event)))


def _log_uniform(rng: np.random.Generator, lo: float, hi: float) -> float:
    """Uniform draw on a logarithmic scale (for frequencies)."""
    return float(np.exp(rng.uniform(math.log(lo), math.log(hi))))


# --------------------------------------------------------------------------
# Track 1: gentle rain
# --------------------------------------------------------------------------

def make_rain(rng: np.random.Generator) -> np.ndarray:
    """Steady gentle rain.

    Layers
      1. fine high-band hiss (about 1-6 kHz with a soft presence bump), slowly
         breathing plus a faint 1-2 Hz flutter;
      2. mid-band patter (about 260-1150 Hz) with granular ~6 Hz modulation,
         suggesting drops hitting leaves and the ground;
      3. a quiet low body (75-260 Hz) so the bed is not thin;
      4. sparse wrap-around events: soft rising "plips" (water drops), tiny
         filtered-noise spatter ticks, and a few deeper drips.
    """
    n = N_SAMPLES
    f = _freqs(n)

    # 1) Fine hiss -- the main "shhh" of steady rain.
    hiss_gain = hp_gain(f, 1000.0, 2) * lp_gain(f, 6200.0, 2) * bump_gain(f, 3000.0, 1600.0, 0.35)
    hiss = shaped_noise(rng, n, hiss_gain)
    hiss *= swell(rng, n, 0.26, 0.16)  # slow breathing, about once per loop
    hiss *= swell(rng, n, 1.70, 0.09)  # faint flutter
    hiss = _unit(hiss)

    # 2) Mid patter -- rain on leaves/ground.
    patter_gain = hp_gain(f, 260.0, 2) * lp_gain(f, 1150.0, 2) * bump_gain(f, 620.0, 340.0, 0.50)
    patter = shaped_noise(rng, n, patter_gain)
    patter *= swell(rng, n, 6.5, 0.22)  # granular patter texture
    patter *= swell(rng, n, 0.22, 0.20)  # slow level drift
    patter = _unit(patter)

    # 3) Low body -- distance / depth, deliberately quiet.
    low_gain = hp_gain(f, 75.0, 2) * lp_gain(f, 260.0, 2)
    low = _unit(shaped_noise(rng, n, low_gain) * swell(rng, n, 0.18, 0.16))

    # 4) Sparse soft transients, each wrapped around the loop boundary.
    drops = np.zeros(n)

    # (a) soft "plips": rising chirps, randomised pitch/decay/level.
    for start in _stratified_times(rng, n, 12, jitter=0.9):
        f0 = _log_uniform(rng, 620.0, 1450.0)
        ratio = rng.uniform(1.30, 1.90)
        decay = rng.uniform(0.010, 0.026)
        attack = rng.uniform(0.0008, 0.0020)
        event = _bubble_event(f0, f0 * ratio, decay, attack_s=attack, harmonic=0.10, cycles=7.5)
        _add_wrapped(drops, start, event * rng.uniform(1.10, 2.00))

    # (b) tiny spatter ticks: very short band-limited noise bursts.
    for start in _stratified_times(rng, n, 20, jitter=1.0, offset=0.31):
        center = rng.uniform(2400.0, 5200.0)
        decay = rng.uniform(0.0015, 0.0045)
        event = _tick_event(rng, center, decay)
        _add_wrapped(drops, start, event * rng.uniform(0.45, 1.05))

    # (c) a few deeper drips.
    for start in _stratified_times(rng, n, 3, jitter=0.8, offset=0.67):
        f0 = rng.uniform(330.0, 520.0)
        ratio = rng.uniform(1.25, 1.60)
        decay = rng.uniform(0.022, 0.040)
        event = _bubble_event(f0, f0 * ratio, decay, attack_s=0.002, harmonic=0.08, cycles=7.5)
        _add_wrapped(drops, start, event * rng.uniform(1.00, 1.50))

    return 1.00 * hiss + 0.42 * patter + 0.12 * low + drops


# --------------------------------------------------------------------------
# Track 2: forest breeze with leaf rustle
# --------------------------------------------------------------------------

def make_breeze(rng: np.random.Generator) -> np.ndarray:
    """Soft forest breeze with leaf rustle.

    Layers
      1. deep wind body (55-320 Hz);
      2. mid wind swell (150-950 Hz, broad resonance near 340 Hz);
      3. light upper air (500-2300 Hz);
      4. leaf rustle (1.7-6.2 kHz) driven by the same gust envelope as the wind,
         with granular 2-14 Hz flutter so leaves chatter rather than hiss;
      5. brighter leaf shimmer (3.2-7.2 kHz) and a few soft leaf ticks.

    The shared slow gust envelope is the key to the character: wind and leaves
    swell together and then settle, while an independent drift keeps it from
    sounding mechanical.
    """
    n = N_SAMPLES
    f = _freqs(n)

    # Envelopes: one dominant gust cycle plus secondary drift and flutter.
    gust = swell(rng, n, 0.16, 0.60)
    drift = swell(rng, n, 0.42, 0.22)
    flutter = swell(rng, n, 0.95, 0.10)

    # 1) Deep wind body.
    deep_gain = hp_gain(f, 55.0, 2) * lp_gain(f, 320.0, 2)
    deep = _unit(shaped_noise(rng, n, deep_gain) * (0.55 * gust + 0.45 * drift) * flutter)

    # 2) Mid wind swell -- the audible "whoosh".
    mid_gain = hp_gain(f, 150.0, 2) * lp_gain(f, 950.0, 2) * bump_gain(f, 340.0, 190.0, 0.50)
    mid = _unit(shaped_noise(rng, n, mid_gain) * (gust ** 1.35) * drift * flutter)

    # 3) Upper air layer, tightly following the gusts.
    air_gain = hp_gain(f, 500.0, 2) * lp_gain(f, 2300.0, 2)
    air = _unit(shaped_noise(rng, n, air_gain) * (0.12 + 0.88 * gust ** 1.7))

    # 4) Leaf rustle -- granular, strongest during gusts.
    leaf_slow = swell(rng, n, 2.6, 0.18)
    leaf_fast = swell(rng, n, 9.0, 0.45)
    leaf_hi = swell(rng, n, 14.0, 0.28)
    leaf_drive = (0.20 + 0.80 * gust) ** 1.5 * leaf_slow * leaf_fast * leaf_hi
    rustle_gain = hp_gain(f, 1700.0, 2) * lp_gain(f, 6200.0, 2) * bump_gain(f, 3300.0, 1700.0, 0.35)
    rustle = _unit(shaped_noise(rng, n, rustle_gain) * leaf_drive)

    # 5) Brighter leaf shimmer.
    shimmer_gain = hp_gain(f, 3200.0, 2) * lp_gain(f, 7200.0, 2)
    shimmer = _unit(
        shaped_noise(rng, n, shimmer_gain)
        * (0.10 + 0.90 * gust ** 2.0)
        * leaf_fast
        * leaf_hi
    )

    # 6) Soft leaf ticks, louder when the gust envelope is high at their onset.
    ticks = np.zeros(n)
    for start in _stratified_times(rng, n, 14, jitter=1.0):
        center = rng.uniform(2300.0, 5200.0)
        decay = rng.uniform(0.003, 0.010)
        event = _tick_event(rng, center, decay)
        gust_factor = float(np.clip(0.55 + 0.55 * gust[start], 0.45, 1.45))
        _add_wrapped(ticks, start, event * rng.uniform(0.35, 0.90) * gust_factor)

    return 0.80 * deep + 1.00 * mid + 0.22 * air + 0.50 * rustle + 0.20 * shimmer + ticks


# --------------------------------------------------------------------------
# Track 3: soft babbling stream
# --------------------------------------------------------------------------

def make_stream(rng: np.random.Generator) -> np.ndarray:
    """Soft babbling stream.

    Layers
      1. mid-band water body (230-1900 Hz) with soft formants near 420, 880
         and 1500 Hz, amplitude-modulated by fast burbling (about 1-9 Hz);
      2. high trickle (1.9-6.5 kHz);
      3. a quiet low bed (70-300 Hz);
      4. wrap-around bubble events: many small rising (and a few falling)
         "burbles", short bright blips, and a handful of deeper plops.
    """
    n = N_SAMPLES
    f = _freqs(n)

    # Burbling envelopes: fast irregular gurgle plus a slow flow swell.
    flow = swell(rng, n, 0.20, 0.28)
    gurgle = swell(rng, n, 5.5, 0.30)
    gurgle_hi = swell(rng, n, 9.0, 0.24)
    shimmer = swell(rng, n, 2.8, 0.18)

    # 1) Mid-band water body with formants.
    body_gain = (
        hp_gain(f, 230.0, 2)
        * lp_gain(f, 1900.0, 2)
        * bump_gain(f, 420.0, 220.0, 0.55)
        * bump_gain(f, 880.0, 380.0, 0.42)
        * bump_gain(f, 1500.0, 520.0, 0.22)
    )
    body = _unit(shaped_noise(rng, n, body_gain) * gurgle * gurgle_hi * flow)

    # 2) High trickle.
    trickle_gain = hp_gain(f, 1900.0, 2) * lp_gain(f, 6500.0, 2) * bump_gain(f, 3200.0, 1400.0, 0.35)
    trickle = _unit(shaped_noise(rng, n, trickle_gain) * gurgle_hi * (0.45 + 0.55 * flow) * shimmer)

    # 3) Quiet low bed.
    low_gain = hp_gain(f, 70.0, 2) * lp_gain(f, 300.0, 2)
    low = _unit(shaped_noise(rng, n, low_gain) * flow)

    # 4) Bubbles.  Levels follow the slow flow envelope at the onset sample.
    bubbles = np.zeros(n)
    level = 0.70 + 0.30 * flow

    # (a) main burbles: mostly rising chirps, occasionally a falling "glug".
    for start in _stratified_times(rng, n, 46, jitter=1.0):
        f0 = _log_uniform(rng, 320.0, 1500.0)
        if rng.random() < 0.18:
            ratio = rng.uniform(0.62, 0.86)  # falling glug
        else:
            ratio = rng.uniform(1.18, 1.85)  # rising burble
        decay = rng.uniform(0.016, 0.045)
        attack = rng.uniform(0.0010, 0.0035)
        event = _bubble_event(f0, f0 * ratio, decay, attack_s=attack, harmonic=0.14, cycles=7.0)
        _add_wrapped(bubbles, start, event * rng.uniform(0.55, 1.35) * level[start])

    # (b) bright short blips.
    for start in _stratified_times(rng, n, 26, jitter=1.0, offset=0.37):
        f0 = _log_uniform(rng, 1100.0, 3200.0)
        ratio = rng.uniform(1.08, 1.55)
        decay = rng.uniform(0.005, 0.013)
        event = _bubble_event(f0, f0 * ratio, decay, attack_s=0.0008, harmonic=0.08, cycles=6.5)
        _add_wrapped(bubbles, start, event * rng.uniform(0.28, 0.70) * level[start])

    # (c) deeper plops.
    for start in _stratified_times(rng, n, 5, jitter=0.9, offset=0.61):
        f0 = rng.uniform(230.0, 430.0)
        ratio = rng.uniform(1.15, 1.45)
        decay = rng.uniform(0.035, 0.065)
        event = _bubble_event(f0, f0 * ratio, decay, attack_s=0.003, harmonic=0.10, cycles=7.0)
        _add_wrapped(bubbles, start, event * rng.uniform(0.70, 1.15) * level[start])

    return 1.00 * body + 0.34 * trickle + 0.20 * low + bubbles


# --------------------------------------------------------------------------
# Loudness normalisation, quantisation, WAV output
# --------------------------------------------------------------------------

BUILDERS: dict[str, Callable[[np.random.Generator], np.ndarray]] = {
    "rain": make_rain,
    "breeze": make_breeze,
    "stream": make_stream,
}


def finalize_track(x: np.ndarray, target_rms_dbfs: float) -> tuple[np.ndarray, bool]:
    """Remove DC, normalise to the target RMS, and guarantee peak headroom.

    Returns (signal, safety_limiter_used).  A memoryless odd soft-limiter
    (transparent below LIMITER_KNEE, asymptote PEAK_CEILING) is only engaged
    if the normalised peak would otherwise exceed PEAK_CEILING.  The good
    designs here stay well below it; the safety net exists so a future tuning
    change can never produce clipping.
    """
    x = np.asarray(x, dtype=np.float64)
    x = x - float(np.mean(x))
    target = 10.0 ** (target_rms_dbfs / 20.0)
    span = PEAK_CEILING - LIMITER_KNEE
    limited = False
    for _ in range(16):
        rms = float(np.sqrt(np.mean(x * x)))
        x = x * (target / rms)
        mag = np.abs(x)
        if float(mag.max()) <= PEAK_CEILING:
            return x, limited
        limited = True
        over = mag > LIMITER_KNEE
        y = x.copy()
        y[over] = np.sign(x[over]) * (LIMITER_KNEE + span * np.tanh((mag[over] - LIMITER_KNEE) / span))
        x = y
    raise RuntimeError("loudness normalisation did not converge")


def quantize_int16(x: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """Convert full-scale floats to int16 with deterministic TPDF dither."""
    # TPDF dither: difference of two uniforms on [0,1), triangular on [-1,1] LSB.
    dither = rng.random(x.size) - rng.random(x.size)
    scaled = np.rint(x * 32767.0 + dither)
    if float(scaled.min()) < -32768.0 or float(scaled.max()) > 32767.0:
        raise RuntimeError("quantisation overflow: signal would clip")
    return scaled.astype("<i2")


def write_wav(path: Path, samples: np.ndarray) -> None:
    """Write mono 16-bit PCM WAV using the standard library only."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SAMPLE_RATE)
        handle.writeframes(samples.astype("<i2", copy=False).tobytes())


def generate(out_dir: Path) -> list[dict[str, object]]:
    """Synthesise, normalise and write all three tracks; return their info."""
    out_dir = Path(out_dir)
    written: list[dict[str, object]] = []
    for name, spec in TRACK_SPECS.items():
        rng = np.random.default_rng(int(spec["seed"]))
        raw = BUILDERS[name](rng)
        if raw.size != N_SAMPLES:
            raise RuntimeError(f"{name}: builder returned {raw.size} samples, expected {N_SAMPLES}")
        signal, limiter_used = finalize_track(raw, float(spec["rms_dbfs"]))
        pcm = quantize_int16(signal, rng)
        path = out_dir / str(spec["file"])
        write_wav(path, pcm)
        written.append(
            {
                "name": name,
                "path": path,
                "seed": int(spec["seed"]),
                "limiter_used": limiter_used,
            }
        )
    return written


# --------------------------------------------------------------------------
# Verification (no audio libraries beyond numpy + wave + struct)
# --------------------------------------------------------------------------

def _parse_riff(path: Path) -> dict[str, object]:
    """Parse the WAV container at byte level and check it is self-consistent."""
    raw = path.read_bytes()
    info: dict[str, object] = {"size": len(raw), "errors": []}
    errors: list[str] = []
    info["errors"] = errors
    if len(raw) < 12 or raw[0:4] != b"RIFF" or raw[8:12] != b"WAVE":
        errors.append("missing RIFF/WAVE signature")
        return info
    riff_size = struct.unpack_from("<I", raw, 4)[0]
    if riff_size != len(raw) - 8:
        errors.append(f"RIFF size {riff_size} != file size - 8 ({len(raw) - 8})")
    pos = 12
    chunks: list[tuple[str, int]] = []
    fmt: tuple[int, int, int, int, int, int] | None = None
    data_size: int | None = None
    while pos + 8 <= len(raw):
        cid = raw[pos : pos + 4]
        csize = struct.unpack_from("<I", raw, pos + 4)[0]
        body = raw[pos + 8 : pos + 8 + csize]
        if len(body) != csize:
            errors.append(f"chunk {cid!r} truncated")
            break
        chunks.append((cid.decode("ascii", "replace"), csize))
        if cid == b"fmt ":
            if csize < 16:
                errors.append("fmt chunk too short")
            else:
                fmt = struct.unpack_from("<HHIIHH", body, 0)
        elif cid == b"data":
            data_size = csize
        pos += 8 + csize + (csize & 1)  # chunks are word-aligned
    if pos != len(raw):
        errors.append(f"trailing bytes after last chunk ({len(raw) - pos})")
    info["chunks"] = chunks
    info["fmt"] = fmt
    info["data_size"] = data_size
    if fmt is not None:
        audio_format, channels, rate, byte_rate, block_align, bits = fmt
        info.update(
            {
                "audio_format": audio_format,
                "channels": channels,
                "sample_rate": rate,
                "byte_rate": byte_rate,
                "block_align": block_align,
                "bits": bits,
            }
        )
        if audio_format != 1:
            errors.append(f"audio format {audio_format} is not PCM (1)")
        if block_align != channels * bits // 8:
            errors.append("block_align inconsistent with channels/bit depth")
        if byte_rate != rate * block_align:
            errors.append("byte_rate inconsistent with sample rate and block_align")
    else:
        errors.append("missing fmt chunk")
    if data_size is None:
        errors.append("missing data chunk")
    elif fmt is not None:
        block_align = fmt[4]
        if block_align == 0 or data_size % block_align != 0:
            errors.append("data chunk size is not a multiple of block_align")
    return info


def _longest_circular_run(mask: np.ndarray) -> int:
    """Longest run of True in a boolean mask considered circularly."""
    m = mask.astype(bool)
    if m.size == 0 or not m.any():
        return 0
    if m.all():
        return int(m.size)
    doubled = np.concatenate([m, m])
    best = 0
    run = 0
    for value in doubled:
        if value:
            run += 1
            best = max(best, run)
        else:
            run = 0
    return min(best, int(m.size))


def _db(value: float) -> float:
    return 20.0 * math.log10(max(float(value), 1e-12))


def analyze_wav(path: Path) -> dict[str, object]:
    """Measure container, level, loop-seam and spectral metrics of one WAV."""
    path = Path(path)
    metrics: dict[str, object] = {"path": str(path), "name": path.name}
    riff = _parse_riff(path)
    metrics["riff"] = riff
    metrics["size"] = riff["size"]

    # Standard-library decode.
    with wave.open(str(path), "rb") as handle:
        metrics["wave"] = {
            "channels": handle.getnchannels(),
            "sampwidth": handle.getsampwidth(),
            "framerate": handle.getframerate(),
            "nframes": handle.getnframes(),
            "comptype": handle.getcomptype(),
            "compname": handle.getcompname(),
        }
        raw = handle.readframes(handle.getnframes())
    data = np.frombuffer(raw, dtype="<i2")
    frames = int(metrics["wave"]["nframes"])
    if data.size != frames:
        raise ValueError(f"{path.name}: decoded {data.size} samples but header says {frames}")
    metrics["duration_s"] = frames / float(metrics["wave"]["framerate"])
    metrics["sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()

    x = data.astype(np.float64) / 32768.0
    rms = float(np.sqrt(np.mean(x * x)))
    peak = float(np.max(np.abs(x)))
    dc = float(np.mean(x))
    metrics.update(
        {
            "rms_linear": rms,
            "rms_dbfs": _db(rms),
            "peak_linear": peak,
            "peak_dbfs": _db(peak),
            "crest_db": _db(peak) - _db(rms),
            "dc_linear": dc,
            "dc_dbfs": _db(abs(dc)),
            "clipped_samples": int(np.sum((data == 32767) | (data == -32768))),
            "near_fullscale_samples": int(np.sum(np.abs(data.astype(np.int32)) >= 32700)),
        }
    )

    # ---- Loop-seam analysis ------------------------------------------------
    seq = data.astype(np.int32)
    seam_step = int(abs(int(seq[0]) - int(seq[-1])))
    steps = np.abs(np.diff(np.concatenate([seq, seq[:1]])))  # circular adjacent steps
    second = np.abs(np.roll(seq, -1, axis=0) - 2 * seq + np.roll(seq, 1, axis=0))
    seam_second = int(second[0])
    metrics.update(
        {
            "seam_step_lsb": seam_step,
            "seam_step_percentile": 100.0 * float(np.mean(steps <= seam_step)),
            "step_median_lsb": float(np.median(steps)),
            "step_p99_lsb": float(np.percentile(steps, 99)),
            "step_max_lsb": int(steps.max()),
            "seam_second_diff_lsb": seam_second,
            "seam_second_diff_percentile": 100.0 * float(np.mean(second <= seam_second)),
        }
    )
    win50 = int(round(0.050 * SAMPLE_RATE))
    win100 = int(round(0.100 * SAMPLE_RATE))
    first50 = x[:win50]
    last50 = x[-win50:]
    seam100 = x[-win100:]
    metrics.update(
        {
            "rms_first_50ms_dbfs": _db(np.sqrt(np.mean(first50 * first50))),
            "rms_last_50ms_dbfs": _db(np.sqrt(np.mean(last50 * last50))),
            "rms_first_100ms_dbfs": _db(np.sqrt(np.mean(x[:win100] ** 2))),
            "rms_last_100ms_dbfs": _db(np.sqrt(np.mean(x[-win100:] ** 2))),
            "rms_seam_100ms_dbfs": _db(np.sqrt(np.mean(seam100 * seam100))),
        }
    )
    metrics["seam_rms_delta_db"] = metrics["rms_seam_100ms_dbfs"] - metrics["rms_dbfs"]

    # ---- Envelope / silence-gap analysis (20 ms windows) --------------------
    win = int(round(0.020 * SAMPLE_RATE))  # 441 samples -> exactly 500 windows
    blocks = frames // win
    block_rms = np.sqrt(np.mean(x[: blocks * win].reshape(blocks, win) ** 2, axis=1))
    block_db = 20.0 * np.log10(np.maximum(block_rms, 1e-12))
    gap_windows = _longest_circular_run(block_db < SILENCE_THRESHOLD_DBFS)
    metrics.update(
        {
            "window_ms": 20.0,
            "windows": int(blocks),
            "window_rms_min_dbfs": float(block_db.min()),
            "window_rms_p5_dbfs": float(np.percentile(block_db, 5)),
            "window_rms_median_dbfs": float(np.median(block_db)),
            "window_rms_p95_dbfs": float(np.percentile(block_db, 95)),
            "window_rms_max_dbfs": float(block_db.max()),
            "longest_gap_s": gap_windows * win / float(SAMPLE_RATE),
            "silence_threshold_dbfs": SILENCE_THRESHOLD_DBFS,
        }
    )

    # ---- Spectral summary (whole-loop periodogram) --------------------------
    spectrum = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(frames, 1.0 / SAMPLE_RATE)
    power = np.abs(spectrum) ** 2
    power[0] = 0.0
    total = float(power.sum())
    centroid = float((freqs * power).sum() / total)
    cumulative = np.cumsum(power) / total
    rolloff95 = float(freqs[np.searchsorted(cumulative, 0.95)])
    band_edges = [
        ("lt100", 0.0, 100.0),
        ("b100_300", 100.0, 300.0),
        ("b300_1500", 300.0, 1500.0),
        ("b1500_5000", 1500.0, 5000.0),
        ("gt5000", 5000.0, float(SAMPLE_RATE) / 2.0 + 1.0),
    ]
    bands = {}
    for key, lo, hi in band_edges:
        sel = (freqs >= lo) & (freqs < hi)
        bands[key] = 100.0 * float(power[sel].sum()) / total
    sub20 = 100.0 * float(power[(freqs > 0) & (freqs < 20.0)].sum()) / total
    metrics.update(
        {
            "centroid_hz": centroid,
            "rolloff95_hz": rolloff95,
            "band_energy_pct": bands,
            "sub20_energy_pct": sub20,
        }
    )

    # ---- Pass / fail checks -------------------------------------------------
    w = metrics["wave"]
    checks: list[tuple[str, bool, str]] = []
    checks.append(("file < 1.5 MiB", metrics["size"] < MAX_FILE_BYTES, f'{metrics["size"]} bytes'))
    checks.append(
        (
            "size in 320-530 KiB design target",
            TARGET_BYTES_LO <= metrics["size"] <= TARGET_BYTES_HI,
            f'{metrics["size"] / 1024.0:.1f} KiB',
        )
    )
    checks.append(("duration 8-12 s", 8.0 <= metrics["duration_s"] <= 12.0, f'{metrics["duration_s"]:.3f} s'))
    checks.append(
        (
            "mono / 16-bit / 22050 Hz PCM",
            w["channels"] == 1 and w["sampwidth"] == 2 and w["framerate"] == SAMPLE_RATE and w["comptype"] == "NONE",
            f'{w["channels"]} ch, {w["sampwidth"] * 8}-bit, {w["framerate"]} Hz',
        )
    )
    checks.append(("RIFF/WAVE chunks self-consistent", len(riff["errors"]) == 0, "; ".join(riff["errors"]) or "ok"))
    checks.append(
        (
            "RMS within -22..-18 dBFS",
            RMS_BAND_DBFS[0] <= metrics["rms_dbfs"] <= RMS_BAND_DBFS[1],
            f'{metrics["rms_dbfs"]:.2f} dBFS',
        )
    )
    checks.append(
        (
            "peak < 1.0 and no clipped samples",
            peak < 1.0 and metrics["clipped_samples"] == 0,
            f'peak {metrics["peak_linear"]:.4f} ({metrics["peak_dbfs"]:.2f} dBFS), clipped {metrics["clipped_samples"]}',
        )
    )
    checks.append(("|DC| < -60 dBFS", abs(dc) < 1e-3, f'{metrics["dc_dbfs"]:.1f} dBFS'))
    checks.append(
        (
            "loop seam is a normal adjacent-sample step (<= p99.5)",
            metrics["seam_step_percentile"] <= 99.5 and metrics["seam_second_diff_percentile"] <= 99.5,
            f'step {seam_step} LSB, p{metrics["seam_step_percentile"]:.1f}; 2nd-diff p{metrics["seam_second_diff_percentile"]:.1f}',
        )
    )
    checks.append(
        (
            "100 ms across seam within 2 dB of whole-track RMS",
            abs(metrics["seam_rms_delta_db"]) <= 2.0,
            f'{metrics["seam_rms_delta_db"]:+.2f} dB',
        )
    )
    checks.append(
        (
            "no silence gap > 0.3 s",
            metrics["longest_gap_s"] <= MAX_SILENCE_GAP_S,
            f'longest window < {SILENCE_THRESHOLD_DBFS:.0f} dBFS: {metrics["longest_gap_s"]:.2f} s '
            f'(quietest 20 ms window {metrics["window_rms_min_dbfs"]:.1f} dBFS)',
        )
    )
    checks.append(
        (
            "no substantial subsonic energy (<20 Hz)",
            sub20 < 1.0,
            f'{sub20:.2f}%',
        )
    )
    metrics["checks"] = checks
    metrics["passed"] = all(ok for _, ok, _ in checks)
    return metrics


def _print_report(metrics_list: list[dict[str, object]]) -> None:
    """Print a compact human-readable verification report."""
    for m in metrics_list:
        w = m["wave"]
        bands = m["band_energy_pct"]
        print(f'=== {m["name"]} ===')
        print(
            f'  file      : {m["size"]} bytes ({m["size"] / 1024.0:.1f} KiB; {m["size"] / 1e6:.3f} MB), '
            f'sha256 {m["sha256"][:16]}...'
        )
        print(
            f'  format    : {w["channels"]} ch, {w["sampwidth"] * 8}-bit PCM, {w["framerate"]} Hz, '
            f'{w["nframes"]} frames, {m["duration_s"]:.3f} s, chunks {m["riff"]["chunks"]}'
        )
        print(
            f'  level     : RMS {m["rms_dbfs"]:.2f} dBFS ({m["rms_linear"]:.4f}), '
            f'peak {m["peak_dbfs"]:.2f} dBFS ({m["peak_linear"]:.4f}), crest {m["crest_db"]:.2f} dB, '
            f'DC {m["dc_linear"]:+.5f} ({m["dc_dbfs"]:.1f} dBFS), clipped samples {m["clipped_samples"]}'
        )
        print(
            f'  loop seam : |x[0]-x[-1]| = {m["seam_step_lsb"]} LSB '
            f'(p{m["seam_step_percentile"]:.1f} of circular adjacent steps; median {m["step_median_lsb"]:.0f}, '
            f'p99 {m["step_p99_lsb"]:.0f}, max {m["step_max_lsb"]}); '
            f'2nd-diff p{m["seam_second_diff_percentile"]:.1f}'
        )
        print(
            f'  seam RMS  : first 50 ms {m["rms_first_50ms_dbfs"]:.2f}, last 50 ms {m["rms_last_50ms_dbfs"]:.2f}, '
            f'100 ms across seam {m["rms_seam_100ms_dbfs"]:.2f} ({m["seam_rms_delta_db"]:+.2f} dB vs whole), '
            f'whole {m["rms_dbfs"]:.2f} dBFS'
        )
        print(
            f'  envelope  : 20 ms windows min {m["window_rms_min_dbfs"]:.1f} / p5 {m["window_rms_p5_dbfs"]:.1f} / '
            f'median {m["window_rms_median_dbfs"]:.1f} / p95 {m["window_rms_p95_dbfs"]:.1f} / max '
            f'{m["window_rms_max_dbfs"]:.1f} dBFS; longest gap < {m["silence_threshold_dbfs"]:.0f} dBFS: '
            f'{m["longest_gap_s"]:.2f} s'
        )
        print(
            f'  spectrum  : centroid {m["centroid_hz"]:.0f} Hz, 95% rolloff {m["rolloff95_hz"]:.0f} Hz; '
            f'energy <100 Hz {bands["lt100"]:.1f}%, 100-300 {bands["b100_300"]:.1f}%, '
            f'300-1500 {bands["b300_1500"]:.1f}%, 1500-5000 {bands["b1500_5000"]:.1f}%, '
            f'>5000 {bands["gt5000"]:.1f}%; <20 Hz {m["sub20_energy_pct"]:.2f}%'
        )
        for label, ok, detail in m["checks"]:
            print(f'  [{"PASS" if ok else "FAIL"}] {label}: {detail}')
        print(f'  RESULT    : {"PASS" if m["passed"] else "FAIL"}')
        print()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Generate and verify Focus World's procedural ambient WAV loops (stdlib + numpy only)."
    )
    default_out = Path(__file__).resolve().parent.parent / "assets"
    parser.add_argument("--out-dir", type=Path, default=default_out, help="directory for ambient-*.wav (default: ../assets)")
    parser.add_argument("--check-only", action="store_true", help="only verify the existing WAV files; do not regenerate")
    parser.add_argument("--no-check", action="store_true", help="skip verification after generating")
    args = parser.parse_args(argv)

    out_dir: Path = args.out_dir
    if not args.check_only:
        written = generate(out_dir)
        for item in written:
            print(
                f'generated {item["path"]} (seed {item["seed"]}, safety limiter used: {item["limiter_used"]})'
            )
        print()

    if args.no_check:
        return 0

    metrics_list: list[dict[str, object]] = []
    for spec in TRACK_SPECS.values():
        path = out_dir / str(spec["file"])
        if not path.exists():
            print(f"missing {path}", file=sys.stderr)
            return 2
        metrics_list.append(analyze_wav(path))
    _print_report(metrics_list)
    failures = [m["name"] for m in metrics_list if not m["passed"]]
    if failures:
        print("FAILED: " + ", ".join(failures), file=sys.stderr)
        return 1
    print("All checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
