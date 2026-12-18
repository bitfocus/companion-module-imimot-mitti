# Changelog

All notable changes to this module are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.0.0-beta.2] - Unreleased

### Added

- Support for Mitti 3:
  - Action: Load Cue by Number / ID
  - Action: Load Cue by Name
  - Action: Load Selected Cue
  - Action: Load Next Cue
  - Action: Load Previous Cue
  - Action: Audio Countdown (requires Mitti 3.0.3)
  - Action: Preserve Pitch
  - Action: Flip Horizontally
  - Action: Flip Vertically
  - Feedback: Audio Countdown Active (requires Mitti 3.0.3)
  - Feedback: Preserve Pitch Enabled
  - Feedback: Flipped Horizontally
  - Feedback: Flipped Vertically
  - Variable: `audio_countdown`
  - Variables: `currentCuePreservePitch`, `currentCueFlipH` and `currentCueFlipV`
  - Force Cut option for the Load actions, Jump to Cue and Jump to Previous / Next / Selected Cue
  - Presets for loading cues, the Audio Countdown, Preserve Pitch and Flip
- Variables: `cueTimeLeft_total_seconds`, `cueTimeElapsed_total_seconds` and `currentCueTRT_total_seconds`, for calculations and progress bars

### Changed

- Requires Companion 5.0.0 or newer, or Buttons 1.8.0 or newer
- Any action or feedback option can now use an expression
- Actions and feedbacks are named by group (eg "Transport - Play") and listed in a logical order
- On / Off / Toggle actions are combined into one action with a State option. Existing buttons are updated automatically
- Goto 30 / 20 / 10 are combined into one Goto End action with a time option. Existing buttons are updated automatically
- Presets redesigned to be consistent and easier to read
- Config: Feedback Port is now a number field. Existing values are converted automatically
- Action: Play Cue at Index now uses a number field. Existing values, including variables, are converted automatically
- Play Selected Cue, Play Cue by Number / ID and the Jump actions use Mitti's newer cue commands (eg `/mitti/selected/play`)
- Variable: `currentCueAudio` shows "Muted" / "Unmuted" instead of "Off" / "On"
- Updates from Mitti are batched, and unchanged values are no longer resent
- Module rewritten in TypeScript
- Action and presets: Transition on Play notes that it isn't available in Mitti 3, which sets transitions per cue
- Bonjour: The module now announces itself to Mitti as "Bitfocus-Mitti-Module" instead of "Companion-Mitti-Module". If Mitti's OSC/UDP Controls **Feedback To** was set to the old name, select the new one.

### Fixed

- Deleted or renumbered cues no longer leave old variables or presets behind
- Changing a cue's settings, volume or speed from Companion now updates its variables and feedbacks
- Feedback: Time Remaining on Playing Cue was wrong for cues longer than an hour
- Variable: `cueTimeElapsed` showed the minutes in place of the hours for cues longer than an hour
- Variable: `currentCueName` could be overwritten by the current cue's volume
- Presets: Off buttons no longer light up before Mitti has reported their state
- Presets: No more unknown feedback warnings on startup
- Presets: Play Cue by ID no longer lists the "current", "previous" and "next" cues
- Config: Changing the IP address to an invalid one now disconnects, instead of staying connected to the old address
- Unexpected cue names from Mitti can no longer corrupt the module's state
- Feedback: Cue setting feedbacks (Loop Enabled, Fade In Enabled…) now work with the "selected" cue, and update when the selection changes
- Feedback: Cue setting feedbacks for the "previous" and "next" cues now update when Mitti reports a change
- Actions: Position and Crop fields now accept variables, like the other text fields
- Action: Scrub by Percent no longer jumps to the start of the playing cue when Mitti hasn't reported the playhead yet, eg without OSC feedback
- Config: An invalid IP address or feedback port now also clears the variables, feedbacks and cue presets of the previous connection
- Actions: Text fields that receive a number from an expression no longer fail (Play / Jump / Load Cue by Name) or skip a value of 0 (Position, Crop)

## [3.10.2] - 2025-12-07

### Fixed

- Possible issues with auto discovery creating multiple instances when more than one network interface is present
- Remove duplicate variables for current, previous, and next cue types
- Prevent "0" cue variable from accidentally showing on import
- Variables no longer provide value until real data is received to avoid confusion

## [3.10.1] - 2025-11-05

### Fixed

- Ensure "current", "next", and "previous" cue values return feedback correctly

## [3.10.0] - 2025-10-18

### Added

- Action: Adjust Current Cue Playback Speed
- Action: Locate Playhead with Timecode
- Variable: Current Cue Playback Speed

## [3.9.2] - 2025-08-31

### Fixed

- Ensure variable values are parsed appropriately in the Scrub Playhead with Timecode action

## [3.9.1] - 2025-06-02

### Fixed

- Prevent non-Mitti OSC endpoints from being suggested in the module configuration dropdown

## [3.9.0] - 2025-03-22

### Added

- Action: Play cue at index
- Action: Toggle Audio Outputs
- Action: Audio Outputs On
- Action: Audio Outputs Off
- Action: Adjust Current Cue Volume
- Action: Scrub Playhead with Timecode
- Feedback: Set In / Out from Playhead Available
- Feedback: Audio Outputs Active
- Variable: `audio_outputs`
- Variable: `currentCueVolume`
- Option to use Force Cut (uses an instant cut, regardless of whether a transition is enabled) for the following actions:
  - Play Selected Cue
  - Play Cue with name
  - Play cue with number / ID
  - Play cue at index

## [3.8.1] - 2025-02-27

### Fixed

- Default to localhost when no Bonjour connections are found
- Prevent crash when feedback port is undefined

## [3.8.0] - 2025-01-18

### Added

- Ability to discover Mitti instances on the network via Bonjour in Companion configuration panel
- Announce the Companion Mitti Module via Bonjour for easy feedback configuration in the Mitti preferences
- Action: Set In from Playhead
- Action: Set Out from Playhead

## [3.7.2] - 2024-11-15

### Changed

- Update default port to new Mitti default for feedback, `51001`. This default will only apply to new installations.

## [3.7.1] - 2024-08-26

### Fixed

- Cleanup development logging

## [3.7.0] - 2024-06-02

### Added

- Feedback: Cue ID - Audio Enabled
- Feedback: Cue ID - Pause at Beginning Enabled
- Feedback: Cue ID - Pause at End Enabled
- Feedback: Cue ID - Fade In Enabled
- Feedback: Cue ID - Fade Out Enabled
- Feedback: Cue ID - Loop Enabled
- Feedback: Cue ID - Transition Enabled
- Feedback: Cue ID - Goto Enabled
- Variable: `cueTimeElapsed`
- Variable: `cueTimeElapsed_hhmmss`
- Variable: `cueTimeElapsed_h`
- Variable: `cueTimeElapsed_m`
- Variable: `cueTimeElapsed_s`

## [3.6.0] - 2024-06-01

### Added

- Ability to select "all" in Cue ID-based actions to apply action to all cues
- Feedback: Cue ID - Audio Status
- Action: Toggle Video Output
- Action: Video Outputs On
- Action: Video Outputs Off
- Variable: `cueTimeLeft_hhmmss`
- Variable: `currentCueTRT_hhmmss`
- Variable: `currentCueTRT_h`
- Variable: `currentCueTRT_m`
- Variable: `currentCueTRT_s`

## [3.5.0] - 2024-05-01

### Added

- Action: Set Cue Playback Speed
- Action: Toggle Video Output
- Action: Video Outputs On
- Action: Video Outputs Off

## [3.4.1] - 2024-01-20

### Fixed

- Prevent error if timecode doesn't match expected format
- Cue time variables showing as undefined

## [3.4.0] - 2023-12-30

### Added

- Action: Adjust Playhead

## [3.3.2] - 2023-08-13

### Fixed

- Feedbacks not updating when variables change

## [3.3.1] - 2023-08-02

### Fixed

- Variables in feedbacks not working

## [3.3.0] - 2023-06-09

### Added

- Variable: `currentCueAudio`
- Variable: `currentCuePauseAtBeginning`
- Variable: `currentCuePauseAtEnd`
- Variable: `currentCueFadeIn`
- Variable: `currentCueFadeOut`
- Variable: `currentCueLoop`
- Variable: `currentCueTransition`
- Variable: `currentCueGoto`

## [3.2.0] - 2023-05-22

### Added

- Ability to set different values for horizontal and vertical scale in Cue Scale action

## [3.1.0] - 2023-01-17

### Added

- Action: Toggle Goto Cue after End
- Action: Goto after End On
- Action: Goto after End Off
- Action: Set Goto after End Cue

## [3.0.0] - 2022-11-25

### Changed

- Rewrite module for Companion v3

## Versions Before 3.0.0

Versions of the module before 3.0.0 are no longer supported.

[4.0.0-beta.1]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.10.2...HEAD
[3.10.2]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.10.1...v3.10.2
[3.10.1]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.10.0...v3.10.1
[3.10.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.9.2...v3.10.0
[3.9.2]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.9.1...v3.9.2
[3.9.1]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.9.0...v3.9.1
[3.9.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.8.1...v3.9.0
[3.8.1]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.8.0...v3.8.1
[3.8.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.7.2...v3.8.0
[3.7.2]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.7.1...v3.7.2
[3.7.1]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.7.0...v3.7.1
[3.7.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.6.0...v3.7.0
[3.6.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.5.0...v3.6.0
[3.5.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.4.1...v3.5.0
[3.4.1]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.4.0...v3.4.1
[3.4.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.3.2...v3.4.0
[3.3.2]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.3.1...v3.3.2
[3.3.1]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.3.0...v3.3.1
[3.3.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.2.0...v3.3.0
[3.2.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.1.0...v3.2.0
[3.1.0]: https://github.com/bitfocus/companion-module-imimot-mitti/compare/v3.0.2...v3.1.0
[3.0.0]: https://github.com/bitfocus/companion-module-imimot-mitti/releases/tag/v3.0.0
