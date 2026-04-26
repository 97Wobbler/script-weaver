# onShow Chip Model

## Purpose

This document is the approval gate for E15-01 / STORY-017. It decides whether `onShow` remains a single event chip or becomes an ordered chip list before implementation starts.

STORY-017 asks for clearer onShow slot UX, drag-and-drop insertion, compatibility with existing onShow display/delete/edit behavior, simulator regression coverage, and an explicit answer for multiple chips and ordering.

## Current State

The current domain model stores one optional chip on every dialogue:

```ts
onShow?: { chipId: string; eventKey: string };
```

This shape is defined in `src/types/dialogue.ts` and mirrored in `src/schemas/dialogue.ts`. `docs/02-architecture/data-model.md` also describes `onShow` as a single object.

Current UI behavior:

- `PropertyPanel.tsx` can add exactly one onShow chip with generated `chipId` and `eventKey`.
- `DialoguePanel.tsx` shows either one editable event-key field with a delete button, or one "add onShow event chip" button.
- `OnShowChipSection.tsx` renders a single `EventChip` on node cards when `dialogue.onShow` exists.
- `EventChip.tsx` is already draggable and writes drag payload data as `type: "event-chip"`, `chipId`, `eventKey`, and optional `sourceNodeKey`.
- `Canvas.tsx` currently treats an event-chip drop on the canvas as "convert this chip into an event node" through `convertEventChipToNode`.
- `convertEventChipToNode` clears `sourceNode.dialogue.onShow` when a dragged chip came from a dialogue node, which only works because there is at most one chip.

Current simulator behavior:

- `SimulatorContainer.tsx` fires `handleOnShow` when a dialogue is shown.
- The simulator reads only `dialogue.onShow?.eventKey`.
- The event is non-blocking: it displays a toast for 3 seconds, logs the event, and does not alter progression.
- Existing simulator ordering is `onEnter` gate first, then dialogue `postMessage`, then onShow toast during the dialogue display path.

Current product semantics:

- `docs/stories/STORY-001-onEnter-onExit-연결-기능.md` says onShow is chip-based, fires at the same time as dialogue display, and has no handle.
- `docs/stories/STORY-002-플로우-시뮬레이터.md` says onShow is shown as a toast and does not affect dialogue progression.
- `docs/stories/STORY-017-onShow-칩-UX-개선.md` introduces multiple-chip layout and optional reorder behavior, but does not define the storage model.

## Decision

Use an ordered list as the canonical onShow model.

Canonical shape after approval:

```ts
export interface OnShowChip {
  chipId: string;
  eventKey: string;
}

onShow?: OnShowChip[];
```

Rationale:

- STORY-017 explicitly raises multiple-chip layout and ordering. Keeping a single chip would force drop behavior to replace the existing chip, which would make "add" ambiguous and make reorder impossible.
- Multiple onShow events are plausible authoring intent: a dialogue may need sound, camera, animation, or analytics callbacks at the same display moment.
- Ordered storage gives deterministic authoring, export, simulator logging, and test assertions even if the runtime later treats the callbacks as visually simultaneous.
- The current single-chip model is simple to migrate because every existing value maps to a one-item list.

Rejected option: keep single chip.

Single chip has lower implementation cost and preserves the current type exactly, but it conflicts with STORY-017's multi-chip UI requirement and would turn drag/drop into a replacement-only interaction. That would likely need another model migration as soon as users ask for multiple display callbacks.

## UX Contract

The property panel should present onShow as a dedicated "onShow events" drop zone on dialogue nodes that support onShow.

Initial implementation scope after approval:

- Text, choice, and input dialogue nodes may display existing onShow chips because `BaseDialogue` already carries the field and `InputNode` already renders `OnShowChipSection`.
- If product wants to limit editing to text/choice only, that must be explicit in implementation. The current type and node-card rendering do not enforce that limit.
- Empty state: show a visible drop target and an add button.
- Populated state: show chips in list order, with editable event keys, remove controls, and drag handles or draggable chip rows.
- Multiple chips should wrap or scroll inside a bounded section rather than expanding the panel without limit.
- Duplicate `eventKey` values should be allowed unless a separate validation story forbids them. The `chipId` remains the stable UI identity.

## Drag And Drop Contract

Drag data should continue to use `type: "event-chip"` with `chipId` and `eventKey`, but drops must distinguish the target:

- Drop on the canvas background: keep current behavior, converting the chip into a standalone event node.
- Drop on an onShow zone: add or move a chip in that dialogue's `onShow` list.
- Drag from an onShow list to another onShow list: move by default.
- Drag from an event node or event source list into an onShow zone: add/copy by default, because the source event node remains a graph node.
- Drag within the same onShow list: reorder.
- Dropping a chip onto a list position inserts before/after the nearest chip according to pointer position.
- Dropping onto an empty zone appends at index 0.

Removal semantics:

- Moving a chip from one dialogue's onShow list to another removes it from the source list.
- Moving the last chip out of a dialogue should leave `onShow` undefined or an empty list normalized to undefined.
- Converting an onShow chip to an event node from a canvas drop removes only that chip, not the whole onShow list.

Accessibility and non-pointer fallback:

- Keep add/edit/delete available without drag/drop.
- Reorder controls can be keyboard-accessible move up/down buttons if pointer drag is the first implementation.

## Simulator Semantics

Multiple onShow chips fire in list order when the dialogue is shown.

Simulator behavior after approval:

- `onEnter` remains blocking and still runs before dialogue display.
- Once the dialogue display path proceeds, all onShow chips are emitted in stored order.
- onShow remains non-blocking. It must not delay text display, choice rendering, input rendering, or progression.
- Simulator logs one line per chip in order.
- UI may show either one combined toast or a short toast queue, but logs and tests must preserve order.

Recommended simulator message wording:

```text
onShow 이벤트[1/3]: play_sound
onShow 이벤트[2/3]: camera_shake
onShow 이벤트[3/3]: analytics_start
```

If an onShow list contains an empty `eventKey`, the simulator should skip firing that chip and warn rather than block the flow. This matches the current non-blocking nature of onShow.

## Migration And Compatibility

Existing data must keep loading.

Compatibility rules:

- Legacy single object:
  ```json
  { "onShow": { "chipId": "chip_1", "eventKey": "play_sound" } }
  ```
  normalizes to:
  ```json
  { "onShow": [{ "chipId": "chip_1", "eventKey": "play_sound" }] }
  ```

- Missing `onShow`, `null`, or an empty list normalize to no onShow chips.
- Invalid list entries without `eventKey` should be ignored or reported as validation warnings. They should not crash import.
- Existing exports should continue to be importable by allowing both legacy object and new array in the schema during the migration window.
- New saves/exports should write only the canonical array shape after migration is implemented.
- Callback-key discovery must treat every item in the array as `dialogue.onShow`.
- Any code that renames callback keys must update every matching chip in every onShow list.

Recommended transitional TypeScript type during implementation:

```ts
export type LegacyOnShowChip = { chipId: string; eventKey: string };
export type OnShowChip = LegacyOnShowChip;
export type OnShowValue = OnShowChip | OnShowChip[];
```

The editor store should expose normalized helpers so components do not repeatedly branch on object versus array.

## Implementation Plan After Approval

1. Add `OnShowChip` and normalization helpers.
2. Update `src/types/dialogue.ts` and `src/schemas/dialogue.ts` to accept legacy object input and canonical array output.
3. Update import/load paths to normalize legacy object values to arrays.
4. Update `PropertyPanel.tsx` and `DialoguePanel.tsx` handlers from single add/remove/edit to list add/remove/update/reorder.
5. Replace or expand `OnShowChipSection.tsx` so node cards render all chips in order with bounded wrapping.
6. Update `EventChip` drag metadata only if needed to identify source list and source index.
7. Add onShow drop-zone handling separately from canvas background drop handling.
8. Update `convertEventChipToNode` so it removes only the dragged chip from the source list.
9. Update `SimulatorContainer.tsx` to iterate normalized onShow chips in order.
10. Update callback key collection and rename/update logic for arrays.
11. Add focused tests:
    - Legacy single object imports as one-item list.
    - Add/delete/edit/reorder onShow chips.
    - Drop event chip onto onShow zone appends or inserts correctly.
    - Canvas drop still converts an onShow chip into an event node and removes only that chip.
    - Simulator fires/logs multiple onShow events in order without blocking progression.

## Approval Summary

Approve or reject this decision:

- Decision: `onShow` becomes an ordered chip list.
- Canonical storage: `onShow?: OnShowChip[]`.
- Compatibility: legacy `{ chipId, eventKey }` values remain readable and migrate to one-item lists.
- Drag/drop: onShow-zone drops add, move, or reorder chips; canvas drops still convert chips into event nodes.
- Simulator: onShow events fire non-blocking in stored order after onEnter allows dialogue display.

Approval means implementation should proceed against this contract. Rejection means E15-01 should stay single-chip, and STORY-017 must be narrowed to replacement-only drag/drop with no reorder behavior.
