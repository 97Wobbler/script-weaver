# Localization Key Policy

## Purpose

ScriptWeaver stores editable text separately from runtime dialogue data. Editors work with actual text, while exported runtime data references localization keys. New keys should carry enough context to be traceable by template and scene without breaking existing projects that already use global counter keys.

This policy implements the BMAD STORY-016 direction and is the source of truth for `LocalizationStore`, localization sync, export/import, and localization tab filtering.

## Key Formats

Newly generated keys use normalized context prefixes when the context is available.

| Text kind | Preferred format | Legacy fallback |
| --- | --- | --- |
| Speaker | `{template_key}_npc_{n}` | `npc_{n}` |
| Dialogue line | `{template_key}_{scene_key}_line_{n}` | `line_{n}` |
| Choice text | `{template_key}_{scene_key}_choice_{n}` | `choice_{n}` |

Examples:

```text
intro_npc_1
intro_forest_line_1
intro_forest_choice_1
```

Speaker keys are scoped by template because speaker names commonly repeat across scenes. Dialogue line and choice keys are scoped by template and scene because they are authored as scene-local content.

## Context Rules

Template context is resolved in this order:

1. Explicit template key passed to the key generator.
2. Current editor template key or project template name.
3. Legacy fallback with no prefix.

Scene context is resolved in this order:

1. Explicit scene key passed to the key generator.
2. Current editor scene key or selected scene node key.
3. `main` only when the project has no usable scene context.
4. Legacy fallback when even `main` would be misleading for an imported legacy structure.

## Normalization

Context segments are normalized before they are used in keys.

- Trim leading and trailing whitespace.
- Convert spaces, hyphens, dots, and slashes to `_`.
- Collapse repeated `_` characters.
- Lowercase ASCII letters.
- Remove characters other than ASCII letters, numbers, and `_`.
- If the normalized segment is empty, treat the context as unavailable.

The numeric suffix is still monotonic per key kind and scope. For example, `intro_forest_line_1` and `intro_cave_line_1` can both exist because their scene scopes differ.

## Compatibility

Existing projects are not automatically migrated. Keys such as `npc_1`, `line_1`, and `choice_1` remain valid and must round-trip through import/export unchanged.

Mixed mode is supported:

- Existing key references keep their original key strings.
- Editing text that already has a key updates or splits from that key according to the existing key-update behavior.
- Newly created text uses contextual keys when the editor can provide context.
- Import must not rename keys as a side effect.
- Export must preserve key strings exactly as stored in node key references and `LocalizationStore`.

Automatic whole-project key migration is intentionally out of scope for the default flow. If migration is added later, it should be an explicit user action with preview, conflict report, and rollback path.

## Module Responsibilities

`src/store/localizationStore.ts`

- Owns key generation and duplicate-text reuse.
- Accepts optional key generation context for template and scene.
- Falls back to legacy global keys when context is unavailable.

`src/store/services/localizationSync.ts`

- Rebuilds localization data from editor state without destroying existing key references.
- Uses the same normalization and scope rules as `LocalizationStore`.

`src/store/domains/nodeOperationsDomain.ts`

- Passes template and scene context when creating text, choice, input, and pasted dialogue nodes.
- Does not rewrite existing imported keys during copy/import flows except when creating new duplicated text references.

`src/store/domains/nodeDomain.ts`

- Uses contextual key generation when text edits need a new key.
- Preserves the current key when a key is uniquely owned and only its text value changes.

`src/utils/importExport.ts`

- Exports and imports key strings without normalization or renaming.
- May validate duplicate or missing localization references, but must not silently mutate keys.

`src/components/LocalizationTab.tsx` and `src/components/LocalizationTools.tsx`

- Treat contextual and legacy keys as first-class keys.
- Filter/search by full key, key kind (`npc`, `line`, `choice`), template prefix, scene prefix, and text value when that data can be derived.

## Verification Checklist

- Creating a new dialogue line inside a known template and scene produces `{template_key}_{scene_key}_line_{n}`.
- Creating a new speaker inside a known template produces `{template_key}_npc_{n}`.
- Creating a new choice inside a known template and scene produces `{template_key}_{scene_key}_choice_{n}`.
- Creating text without usable context still produces legacy `npc_{n}`, `line_{n}`, or `choice_{n}` keys.
- Importing a legacy project and exporting it again preserves existing key strings.
- The localization tab can search and filter both contextual and legacy keys.
