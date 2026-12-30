// Made by scripts/gamepad-art.ts from docs/mockups/player/gamepad.js: run it again rather than editing this file.
export const pad = {
  "w": 520,
  "h": 356,
  "jobs": {
    "move": {
      "d": "M181.3 146.2L181.3 292L220.7 292L220.7 185.8M201 292L201 304",
      "dots": [
        [
          181.3,
          146.2
        ],
        [
          220.7,
          185.8
        ]
      ],
      "at": {
        "x": 38.7,
        "y": 85.4,
        "a": "c"
      }
    },
    "scroll": {
      "d": "M299.3 173.1L299.3 342",
      "dots": [
        [
          299.3,
          173.1
        ]
      ],
      "at": {
        "x": 57.6,
        "y": 96.1,
        "a": "c"
      }
    },
    "choose": {
      "d": "M338.7 161.6L338.7 304",
      "dots": [
        [
          338.7,
          161.6
        ]
      ],
      "at": {
        "x": 62.8,
        "y": 85.4,
        "a": "l"
      }
    },
    "back": {
      "d": "M353.2 148.7L410 148.7",
      "dots": [
        [
          353.2,
          148.7
        ]
      ],
      "at": {
        "x": 77.3,
        "y": 41.8,
        "a": "l"
      }
    },
    "game": {
      "d": "M338.7 137.2L356.7 107.2L410 107.2",
      "dots": [
        [
          338.7,
          137.2
        ]
      ],
      "at": {
        "x": 77.3,
        "y": 30.1,
        "a": "l"
      }
    },
    "help": {
      "d": "M260 138.8L260 44",
      "dots": [
        [
          260,
          138.8
        ]
      ],
      "at": {
        "x": 50,
        "y": 12.4,
        "a": "c"
      }
    },
    "tabs": {
      "d": "M189 113L189 11L331 11L331 113",
      "dots": [
        [
          189,
          113
        ],
        [
          331,
          113
        ]
      ],
      "at": {
        "x": 50,
        "y": 3.1,
        "a": "c"
      }
    },
    "menu-l": {
      "d": "M149.7 102.5L137.7 102.5L137.7 40",
      "dots": [
        [
          149.7,
          102.5
        ]
      ],
      "at": {
        "x": 28,
        "y": 11.2,
        "a": "r"
      }
    },
    "menu-r": {
      "d": "M370.3 102.5L382.3 102.5L382.3 40",
      "dots": [
        [
          370.3,
          102.5
        ]
      ],
      "at": {
        "x": 72,
        "y": 11.2,
        "a": "l"
      }
    }
  },
  "dim": {
    "trigger-l": "menu-l",
    "trigger-r": "menu-r",
    "bumper-l": "tabs",
    "bumper-r": "tabs"
  }
} as const;

export type PadJob = keyof typeof pad.jobs;
