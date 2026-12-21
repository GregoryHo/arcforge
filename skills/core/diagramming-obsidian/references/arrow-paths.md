# Arrow-path collisions

Four arrow-path collisions recur. Each is a real pixel overlap that
`check_overlaps.py` catches *after* the build, and that costs nothing to avoid
before it:

- **Converging arrows** travel the corridor below their source elements, crossing any annotation placed directly under those boxes.
- **Back-edges** routed horizontally at the Y-midpoint of a zone they merely pass through will cross that zone's contents.
- **Decision-diamond yes/no labels** at the bottom of the diamond sit in the fan-out exit path of anything leaving from below.
- **Back-edge labels** placed at the arrow's own vertical-run X-coordinate land on top of the line.

A path that crosses an unrelated element gets repositioned **before** building.
Fix strategies once built: `layout-heuristics.md` Part 2.
