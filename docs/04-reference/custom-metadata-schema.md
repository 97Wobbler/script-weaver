# Custom Metadata Schema

## Scope

This document is an approval gate for E13-01 / STORY-021. It defines the data contract for dialogue-node metadata before implementation. It does not implement editor UI, runtime behavior, or export code.

The design is grounded in the current v3 data model:

- Canonical editor data lives in `EditorState.nodes: Record<string, NodeWrapper>`.
- Dialogue content lives under `EditorNodeWrapper.dialogue`.
- Project JSON export `exportToJSONV3` currently serializes the full `nodes` map.
- Runtime/game JSON export `exportToGameJSON` currently builds a separate `{ scenes, nodes }` shape from dialogue wrappers.
- Zod schemas currently use `.passthrough()`, so older imports can tolerate additive fields even before all consumers understand them.

## Decision

Add custom metadata to dialogue nodes as a dialogue-level array:

```ts
export type DialogueMetadataType = "emotion" | "camera" | "sfx" | (string & {});

export interface DialogueMetadataEntry {
  type: DialogueMetadataType;
  key: string;
  params?: Record<string, unknown>;
}

export interface BaseDialogue {
  // existing fields...
  metadata?: DialogueMetadataEntry[];
}
```

Metadata belongs to `BaseDialogue`, not to `BaseNodeWrapper`.

Rationale:

- STORY-021 asks for emotion/camera/SFX attached to dialogue nodes.
- `BaseDialogue` is shared by text, choice, and input dialogue nodes, so one field covers all dialogue variants.
- Scene, event, condition-router, and end nodes have different semantics and should not inherit dialogue presentation metadata.
- Type conversion currently preserves an explicit allowlist of common dialogue fields in `buildConvertedDialogue`; implementation must add `metadata` there so converting text/choice/input nodes does not drop metadata.

## Editor Storage Shape

In the canonical editor/project export, metadata is stored inside the dialogue object:

```json
{
  "version": "3.0.0",
  "templateName": "Example",
  "nodes": {
    "node_001": {
      "nodeKey": "node_001",
      "nodeType": "dialogue",
      "position": { "x": 120, "y": 80 },
      "dialogue": {
        "type": "text",
        "speakerText": "Ari",
        "contentText": "We need to move now.",
        "metadata": [
          {
            "type": "emotion",
            "key": "urgent",
            "params": {
              "intensity": 0.8
            }
          },
          {
            "type": "camera",
            "key": "close_up",
            "params": {
              "target": "speaker",
              "durationMs": 400
            }
          },
          {
            "type": "sfx",
            "key": "alarm_loop",
            "params": {
              "volume": 0.65,
              "loop": true
            }
          }
        ]
      }
    }
  },
  "localizationData": {},
  "metadata": {
    "exportedAt": "2026-04-26T00:00:00.000Z",
    "totalNodes": 1,
    "totalKeys": 0
  }
}
```

`ScriptWeaverExportV3` should require no top-level shape change. Because `exportToJSONV3` serializes `nodes` directly, metadata will be preserved in project JSON after the type/schema accepts it.

## Metadata Entry Contract

Each metadata entry has three fields:

```ts
{
  type: string;
  key: string;
  params?: Record<string, unknown>;
}
```

### `type`

`type` identifies the metadata namespace and dispatch category.

Initial first-class values:

- `emotion`: character or line delivery state.
- `camera`: camera direction or shot transition.
- `sfx`: sound effect cue.

Future custom values are allowed as strings, but they must follow the same validation rules. Unknown types are preserved on import/export and ignored by consumers that do not support them.

### `key`

`key` identifies the concrete cue inside the namespace.

Examples:

- `emotion: "happy"`, `"angry"`, `"urgent"`.
- `camera: "close_up"`, `"pan_left"`, `"shake"`.
- `sfx: "door_open"`, `"alarm_loop"`, `"impact_heavy"`.

Keys are not localization keys and must not be stored in `localizationData`.

### `params`

`params` contains optional cue-specific data. It must be a plain JSON object and must remain JSON-serializable.

Recommended initial params:

```ts
type EmotionParams = {
  intensity?: number; // 0..1
  target?: "speaker" | "listener" | string;
};

type CameraParams = {
  target?: "speaker" | "listener" | "scene" | string;
  durationMs?: number;
  easing?: string;
};

type SfxParams = {
  volume?: number; // 0..1
  loop?: boolean;
  delayMs?: number;
};
```

These params are recommendations, not separate storage shapes. Runtime integrations may define stricter per-key contracts later, but the editor schema should stay generic enough to preserve unknown custom params.

## Validation Rules

The base schema should enforce structural validity without overfitting runtime catalogs:

- `metadata` is optional. Missing and empty metadata are valid.
- `metadata` must be an array when present.
- Each item must be an object with `type` and `key`.
- `type` must be a non-empty string after trimming.
- `key` must be a non-empty string after trimming.
- `type` and `key` should use stable identifier strings: recommended pattern `^[a-z][a-z0-9_-]*$`.
- `params`, when present, must be a plain JSON object.
- `params` must not contain functions, class instances, `Date`, `Map`, `Set`, `undefined`, `NaN`, or circular references.
- For known numeric params such as `intensity` and `volume`, values should be finite numbers in `0..1`.
- For duration and delay params, values should be finite numbers greater than or equal to `0`.

Validation severity:

- Missing `type` or `key`: error.
- Non-object `params`: error.
- Unsupported but well-formed `type`: warning at most, not an import blocker.
- Unknown param names under a known type: preserve and warn only if the UI is validating against a known catalog.
- Duplicate identical `{ type, key, params }` entries on the same dialogue: warning, not error.

## Runtime Export Shape

The runtime/game JSON node shape should add the same metadata array to each exported dialogue node:

```ts
export interface GameDialogue {
  type: "text" | "choice" | "input" | "condition-router" | "end";
  // existing fields...
  metadata?: DialogueMetadataEntry[];
}
```

Runtime export example:

```json
{
  "scenes": {
    "main": {
      "startNodeKey": "main_0"
    }
  },
  "nodes": {
    "main_0": {
      "type": "text",
      "speakerKey": "speaker_ari",
      "textKey": "line_001",
      "nextNodeKey": "main_1",
      "metadata": [
        {
          "type": "emotion",
          "key": "urgent",
          "params": {
            "intensity": 0.8
          }
        },
        {
          "type": "sfx",
          "key": "alarm_loop",
          "params": {
            "volume": 0.65,
            "loop": true
          }
        }
      ]
    }
  }
}
```

Runtime expectations:

- Metadata is declarative. Export does not execute cues.
- Runtime consumers dispatch by `type`, then resolve `key` in their own cue registry.
- Unknown metadata types or keys must be ignored without failing dialogue playback.
- Runtime consumers must not mutate metadata in place.
- Metadata order is meaningful for author intent and should be preserved. If multiple cues are present on the same node, the runtime should process them in array order unless a future runtime contract says otherwise.
- A metadata cue is associated with showing or entering the dialogue node, not with selecting a choice. Choice-specific metadata is out of scope for E13-01.

## Compatibility And Migration

This is an additive v3 project-data change.

Compatibility constraints:

- Existing project files without `dialogue.metadata` remain valid.
- Imported files with metadata must preserve it in the v3 `nodes` map.
- Unknown metadata `type`, `key`, and `params` must be preserved by project import/export.
- `exportToJSONV3` can keep version `3.0.0` if the project treats metadata as an additive field under the existing passthrough-compatible schema. If downstream consumers need a stricter contract boundary, bumping to `3.1.0` is acceptable but must be coordinated with import compatibility.
- Legacy v2/template imports do not require migration. Missing metadata should become `undefined`, not `[]`, unless UI code needs an empty array for editing state.
- Do not migrate existing `onShow` event chips into metadata. `onShow` currently represents callback/event behavior; metadata represents declarative presentation cues.
- Do not put metadata in the top-level export `metadata` object. That object is file/export diagnostic metadata (`exportedAt`, counts), not dialogue presentation metadata.
- Do not put metadata in `BaseNodeWrapper`; graph nodes that are not dialogue nodes should not silently accept dialogue cue data.

Potential migration helper for future tooling:

1. Load v3 nodes.
2. For each dialogue node, if `dialogue.metadata` is missing, leave it missing.
3. If `dialogue.metadata` exists but is not an array, fail import validation or repair only with explicit user confirmation.
4. If entries have valid `type` and `key` but unknown params, preserve params.

## Implementation Plan After Approval

1. Add `DialogueMetadataEntry` and related type aliases to `src/types/dialogue.ts`, and add `metadata?: DialogueMetadataEntry[]` to `BaseDialogue`.
2. Add `DialogueMetadataEntrySchema` in `src/schemas/dialogue.ts`, then add `metadata` to `BaseDialogueSchema`.
3. Add `metadata?: DialogueMetadataEntry[]` to `GameDialogue` in `src/utils/importExport.ts`.
4. In `buildExportNodes`, copy `dialogue.metadata` to `nodeData.metadata` for dialogue nodes when the array is present and non-empty.
5. Update `buildConvertedDialogue` so text/choice/input conversion preserves `metadata`.
6. Add validation coverage for required `type`/`key`, JSON-object `params`, and known numeric ranges where practical.
7. Add property-panel UI after the data contract lands: add/edit/remove metadata entries on dialogue nodes only.
8. Add tests for project JSON roundtrip, runtime export inclusion, node type conversion preservation, and invalid metadata rejection/warnings.

Expected touched implementation areas:

- `src/types/dialogue.ts`
- `src/schemas/dialogue.ts`
- `src/utils/importExport.ts`
- `src/store/domains/nodeConversion.ts`
- `src/components/PropertyPanel.tsx`
- `src/components/PropertyPanel/DialoguePanel.tsx`
- possible new `src/components/PropertyPanel/MetadataEditor.tsx`
- relevant unit/integration tests

## Approval Decision Summary

Approve or reject this specific contract:

- Store dialogue metadata at `EditorNodeWrapper.dialogue.metadata`, inherited from `BaseDialogue`.
- Use an ordered array of entries shaped as `{ type: string, key: string, params?: Record<string, unknown> }`.
- Treat `emotion`, `camera`, and `sfx` as initial first-class types while preserving unknown future custom types.
- Keep project JSON export shape unchanged except for the additive `dialogue.metadata` field inside nodes.
- Add the same `metadata` array to runtime/game JSON dialogue nodes.
- Validate structure strictly enough to prevent malformed data, but preserve unknown custom metadata for forward compatibility.
- Do not migrate `onShow`, top-level export metadata, or non-dialogue nodes into this metadata model.

