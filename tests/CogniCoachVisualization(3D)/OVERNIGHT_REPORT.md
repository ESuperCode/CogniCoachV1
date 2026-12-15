
## Trajectory control (worker11 + engine)
- The AI plan now carries a `trajectory` (target side/height, distance, speed, arc, curve, spin); prompt words
  ("top bins", "far post", "down the line", "cross court", "chip", "driven", "knuckle", "backspin", "20 yards")
  override it. The lab shows the flight it used under the viewer ("Flight: aim left top, curve left ...").
- Verified in the dev build (v=20261214l):
  - "soccer curve shot top bins": bends left, finishes top-left corner (x -2.1, y 1.6 at the goal line).
  - "soccer shot bottom left corner": x -2.0, y 0.1. "soccer driven shot near post": right, low, 28 m/s.
  - AI: "curl a free kick over the wall into the top left corner" -> instep_kick (left), high arc to 2.2 m, top-left corner.
  - Table tennis: forehand down the line lands right; backspin push cross court lands left; lob arcs high. All checks pass.
  - Table tennis backhand: handoff audit now passes (paddle arm locked in ArmFix).
  - "tenis backhnd" (AI path) -> corrected, two-hand backhand over a net, checks pass.
- Equipment: a named sport wins over other sports' generic words (soccer chip shot no longer adds a golf club);
  "curl" only means dumbbells for gym curls; tennis and badminton get their net.
- Basketball passes go to a partner's chest instead of the hoop. Flights never dip under the floor.
