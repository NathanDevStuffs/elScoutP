/*
 * Scouting config — EDIT THIS FILE EACH SEASON.
 *
 * The Pit form, the Match form and the Admin dashboard all read this file,
 * so the fields you list here are the fields that get scouted, sent in the
 * QR code, averaged and exported.
 *
 * The match fields below are PLACEHOLDERS. Replace them with the real
 * scoring actions from this season's game manual.
 *
 * Field types:
 *   count  – a number of game pieces / actions (0, 1, 2 …). Points = count × points.
 *   bool   – yes / no. Points = points if yes.
 *   choice – pick one option. Each option can carry its own points.
 *   rating – 1 … max (default 5). No points; averaged on the dashboard.
 *   text   – free text (pit form only, or short notes).
 *
 * `phase` puts a scoring field into Auto, TeleOp or Endgame. Fields with no
 * phase score no points but still show up on the dashboard (as % or average).
 *
 * Keep `key`s short: they go into the QR code, and shorter keys = easier scans.
 * Never reuse an old key for a different meaning mid-season.
 */
window.SCOUT_CONFIG = {
  teamNumber: 32205,
  season: "FTC 2026–27",
  formatVersion: 1,

  match: {
    phases: [
      { key: "auto", label: "Auto" },
      { key: "teleop", label: "TeleOp" },
      { key: "endgame", label: "Endgame" },
    ],
    fields: [
      { key: "aMove", label: "Left starting area", phase: "auto", type: "bool", points: 3 },
      { key: "aHi", label: "High goal", phase: "auto", type: "count", points: 6 },
      { key: "aLo", label: "Low goal", phase: "auto", type: "count", points: 3 },

      { key: "tHi", label: "High goal", phase: "teleop", type: "count", points: 3 },
      { key: "tLo", label: "Low goal", phase: "teleop", type: "count", points: 1 },

      {
        key: "end", label: "End position", phase: "endgame", type: "choice",
        options: [
          { value: "none", label: "None", points: 0 },
          { value: "park", label: "Parked", points: 3 },
          { value: "low", label: "Low climb", points: 10 },
          { value: "high", label: "High climb", points: 20 },
        ],
      },

      { key: "drv", label: "Driver skill", type: "rating", max: 5 },
      { key: "def", label: "Played defense", type: "bool" },
      { key: "brk", label: "Broke / disabled", type: "bool" },
    ],
  },

  pit: {
    fields: [
      { key: "drive", label: "Drivetrain", type: "choice", options: ["Mecanum", "Tank", "Swerve", "Other"] },
      { key: "auto", label: "Auto routines", type: "text" },
      { key: "best", label: "Best at", type: "text" },
      { key: "end", label: "Endgame ability", type: "text" },
      { key: "conf", label: "Team confidence", type: "rating", max: 5 },
    ],
  },
};
