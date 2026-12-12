# Edit History for Safelight

The Develop **Edit** panel: Undo, Redo and Reset for the photo you are
editing.

- **Undo / Redo:** step back and forward through the photo's edit history.
  Each is greyed out when there is no step to move to.
- **Reset:** start the photo over at its defaults. The reset is a history
  step of its own, so Undo brings the edit back. It is greyed out while the
  photo already looks as it did at its Original or a Reset, unless the photo
  needs updating to the current processing. Values an extension works out for
  each photo and marks as worked out, such as a lens profile's corrections,
  don't count: a Reset keeps them. Values an extension works out without
  marking them count as edits, so Reset can stay lit where it changes nothing
  you can see.
- **Local undo / Local redo:** take back or bring forward only the last
  change of one extension, keeping every other tool's edits. It is the
  extension you edited last, or the one picked on the History panel's Local
  tab. Hover a button to see which step it moves. Each is a new history step,
  so the global Undo takes it back. Needs Safelight 3.2.8 or later.

Right-clicking the panel's header offers the same reset.

Until Safelight 3.2.0 this panel was built in. It keeps the built-in panel's
id (`core.edit`), so layouts saved before then keep it where it was.

## Languages

From 1.2.0, on Safelight 3.2.11 or newer, the panel follows Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. The history steps named in Local undo's and Local redo's tooltips stay in English, because they are saved with the edit.

## Development

```bash
npm install
npm run typecheck
npm run build    # dist/index.js, the file Safelight loads
npm test         # vitest; the bundle checks read dist/, so build first
npm run check    # all three, in that order
```

Safelight hands the extension its own React through `api.react`, so the
bundle never includes React. `src/safelight.d.ts` mirrors the part of the
app's extension API the extension uses.

## Licence

GPL-3.0-only with an attribution term (GPL v3 §7b), the same licence as Safelight; see LICENSE. Copyright (C) 2026 Anthony Reimche.
