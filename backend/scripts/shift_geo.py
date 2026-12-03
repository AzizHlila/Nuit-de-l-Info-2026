"""Translate every coordinate in app/mock/v1 to a new anchor.

    python scripts/shift_geo.py --lat -24.727390 --lon 15.342391

Use it when the expedition location changes. The simulator reads its anchors from
app/simulation/geo.py, so update that file's CAMP/HELIPAD/RIDGE constants too.
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re

OLD_CAMP = (-24.4655, 15.2013)  # anchor the mock files were originally written around
MOCK_ROOT = pathlib.Path(__file__).resolve().parent.parent / "app" / "mock" / "v1"


def shift_text(text: str, delta_lat: float, delta_lon: float) -> str:
    text = re.sub(
        r'("lat":\s*)(-?\d+\.?\d*)',
        lambda m: f"{m.group(1)}{round(float(m.group(2)) + delta_lat, 6)}",
        text,
    )
    return re.sub(
        r'("lon":\s*)(-?\d+\.?\d*)',
        lambda m: f"{m.group(1)}{round(float(m.group(2)) + delta_lon, 6)}",
        text,
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--lat", type=float, required=True, help="New camp latitude")
    parser.add_argument("--lon", type=float, required=True, help="New camp longitude")
    args = parser.parse_args()

    delta_lat = round(args.lat - OLD_CAMP[0], 6)
    delta_lon = round(args.lon - OLD_CAMP[1], 6)
    if not delta_lat and not delta_lon:
        print("Already at this anchor, nothing to do.")
        return

    shifted = 0
    for file in sorted(MOCK_ROOT.rglob("*.json")):
        text = shift_text(file.read_text(encoding="utf-8"), delta_lat, delta_lon)
        json.loads(text)
        file.write_text(text, encoding="utf-8")
        shifted += 1
    print(f"Shifted {shifted} files by ({delta_lat}, {delta_lon}). Update app/simulation/geo.py.")


if __name__ == "__main__":
    main()
