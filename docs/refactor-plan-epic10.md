# Epic 10 Refactor Plan: Canvas, App, and PropertyPanel

BMAD `STORY-012` should be executed as behavior-preserving slices. This document is the approval gate for `E10-05` and `E10-06`; do not start the refactor until the plan is approved.

## Current Shape

- `src/App.tsx` is 659 lines and owns top-level tab layout, toolbar actions, project import/export, template-name modal, node creation buttons, simulator launch, toast/status wiring, and pane composition.
- `src/components/Canvas.tsx` is 1450 lines and owns React Flow node conversion, edge generation, drag/move handling, connection semantics, keyboard shortcuts, context menus, drag/drop event-chip conversion, and selection orchestration.
- `src/components/PropertyPanel.tsx` is 687 lines and owns resizable panel behavior, local text draft state, dialogue editing, choice editing, onShow chip editing, scene/event forms, and condition-router forms.
- `src/store/domains/nodeDomain.ts` and `nodeOperationsDomain.ts` already contain the stable behavioral APIs. The refactor should move component rendering/handler code, not redesign store contracts.

## Non-Goals

- Do not change public store API names in `useEditorStore`.
- Do not change node data schema, export/import schema, localization key policy, simulator behavior, or history semantics.
- Do not introduce a new state-management library or UI framework.
- Do not combine this refactor with feature work such as end nodes, metadata fields, or onShow drag-and-drop.

## Slice 1: PropertyPanel Split (`E10-05`)

Target files:

- Keep `src/components/PropertyPanel.tsx` as the container for selected-node lookup, resize behavior, local draft state, and shared commit handlers.
- Add `src/components/PropertyPanel/DialoguePanel.tsx` for dialogue common fields, type selector, speed selector, onShow section, and Text/Input/Choice conditional fields.
- Add `src/components/PropertyPanel/ChoiceListEditor.tsx` for choice rows, add/remove choice buttons, local choice text handlers, and choice keydown/composition behavior.
- Add `src/components/PropertyPanel/ScenePanel.tsx` for scene key/description fields.
- Add `src/components/PropertyPanel/EventPanel.tsx` for event key/description fields.
- Add `src/components/PropertyPanel/ConditionRouterPanel.tsx` for condition add/remove/update UI.
- Optionally add `src/components/PropertyPanel/types.ts` only if prop types become noisy.

Commit order:

1. Extract `ScenePanel` and `EventPanel`; verify smoke test after this small move.
2. Extract `ConditionRouterPanel`; keep update logic identical and still call `useEditorStore.getState().updateNode` until a later behavior refactor is approved.
3. Extract `ChoiceListEditor`; pass explicit handlers from the container rather than moving localization/history behavior.
4. Extract `DialoguePanel`; leave `PropertyPanel.tsx` as orchestrator and remove duplicated inline JSX.

Required checks:

- `npm run build`
- `npm run test:smoke`
- `npx vitest run tests/integration/REFACTOR-V3-COMP-001.test.tsx tests/unit/BUG-002-convertNodeType.test.ts`
- Manual: select each node type, edit one field, blur/Enter commit, then undo/redo once.

Primary risks:

- IME composition handlers for Korean text edits can regress if choice/text inputs are split carelessly.
- History grouping can change if commit handlers move and call `pushToHistoryWithTextEdit` at different times.
- Type conversion can drop common fields if `DialoguePanel` re-creates dialogue props instead of delegating to existing store methods.

## Slice 2: Canvas Handler Split (`E10-06`)

Target files:

- Keep `src/components/Canvas.tsx` as the React Flow composition root.
- Add `src/components/Canvas/nodeAdapters.ts` for `convertToReactFlowNode`, scene/event/condition-router node conversion, and node-type arrays.
- Add `src/components/Canvas/edgeAdapters.ts` for dialogue, scene, event, input target, and condition-router edge generation.
- Add `src/components/Canvas/useCanvasKeyboard.ts` for Delete/Backspace, Cmd/Ctrl+A, copy, paste, and duplicate shortcuts.
- Add `src/components/Canvas/useCanvasContextMenu.ts` for node/pane context menu state and actions.
- Add `src/components/Canvas/useCanvasDrag.ts` for drag start/drag/drag stop and multi-selection movement helpers.
- Add `src/components/Canvas/useCanvasConnections.ts` for `handleConnect` target-type routing.

Commit order:

1. Extract pure adapters (`nodeAdapters.ts`, `edgeAdapters.ts`) first; no store writes.
2. Extract drag helpers into `useCanvasDrag`; keep the same dependencies and update functions.
3. Extract keyboard/context-menu hooks; preserve the existing input/contentEditable guard.
4. Extract connection handling last because it has the highest behavioral risk.

Required checks:

- `npm run build`
- `npm run test:smoke`
- `npx vitest run tests/unit/BUG-002-convertNodeType.test.ts tests/integration/STORY-014-INT-001.test.ts tests/integration/STORY-015-INT-001.test.ts`
- Manual: create all node types, connect every handle type, multi-select drag, copy/paste, delete, duplicate, context-menu start simulation.

Primary risks:

- Keyboard handlers currently use document-level capture and must keep the input/contentEditable guard.
- Connection logic touches Text, Choice, Input, onTrySkip, ConditionRouter, Event, and Scene paths; it should be moved without changing target normalization.
- React Flow node/edge adapter extraction can accidentally change `selected`/`pointerEvents` behavior for hidden nodes.

## Approval Criteria

Approve `E10-05` only if the team accepts the file boundaries above and agrees that `PropertyPanel` split is purely structural. Approve `E10-06` only after `E10-05` is merged or committed cleanly and smoke/build remain green.

If the first refactor slice uncovers behavioral bugs, stop and create a fix task before continuing to the next slice.
