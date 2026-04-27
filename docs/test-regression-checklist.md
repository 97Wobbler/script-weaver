# Regression Test Checklist

Implements `STORY-013` as the practical regression plan for Script Weaver. Use this document before merging high-risk editor, data, simulator, localization, and history changes.

This plan uses the existing Vitest and Playwright setup only. Do not add a new test framework for these checks.

## Scope

Covered regression areas:

- Node editing: create, select, edit, delete, type conversion, connection changes, movement.
- Layout: global layout, descendant layout, anchor preservation, mixed node graphs.
- Export/import: project JSON, runtime JSON, CSV, migration, localization preservation.
- Simulator: start/exit, text progression, choices, input, condition router, events, skip behavior.
- Localization: key generation, text sync, tab/search/edit flow, CSV flow.
- Undo/redo: node operations, connections, type conversion, layout-affecting operations, localization state.

## Existing Automation Inventory

| Area | Existing automated checks | Current coverage judgment |
| --- | --- | --- |
| Smoke/editor boot | `REFACTOR-V3-SMOKE-001`, `REFACTOR-V3-SMOKE-002`, `REFACTOR-V3-SMOKE-003` | Automated smoke coverage for basic creation, PropertyPanel render, and project save/load. |
| Node selection/editing | `REFACTOR-V3-E2E-001`, `REFACTOR-V3-E2E-002` | Automated for PropertyPanel display and text edits on core dialogue nodes. Manual still required for delete, movement, multi-select, and connection edge cases. |
| Node type conversion | `BUG-002-convertNodeType.test.ts` | Automated for Text/Choice/Input conversion field preservation. |
| ConditionRouterNode | `STORY-005-UNIT-001`, `STORY-005-COMP-001`, `STORY-005-INT-001`, `STORY-005-E2E-001` | Automated for create/render/export-import/basic E2E editing. Simulator path remains mostly manual. |
| Scene/Event nodes | `REFACTOR-V3-COMP-001` | Automated integration coverage for create/update/delete/export-import. Keep a manual pass for canvas and simulator behavior. |
| Export/import | `REFACTOR-V3-SMOKE-003`, `REFACTOR-V3-E2E-003`, `STORY-005-INT-001` | Automated for project save/load, node restoration, selected set restoration, localization restoration, and ConditionRouterNode preservation. Runtime JSON and CSV need more focused automation. |
| Localization store | `REFACTOR-V3-INT-001`, `REFACTOR-V3-E2E-003` | Automated for key creation/update/delete/undo/import scenarios at store level. Localization tab UI remains manual. |
| Layout | None dedicated; planned in `docs/archive/reports/test-design-refactoring-v3.0.md` as `REFACTOR-V3-INT-002` and `REFACTOR-V3-UNIT-001` | Manual only for current merge decisions. |
| Simulator | Partial through `STORY-005-E2E-001` UI flows; no direct simulator assertions | Manual only for critical runtime flow. |
| Undo/redo | Partial in `REFACTOR-V3-INT-001` for LocalizationStore restore | Manual only for broad editor history behavior. |

Note: `docs/archive/reports/test-execution-report.md` records historical failures in some integration tests. Treat the mapping above as "test exists", not proof that the latest branch is green until the pre-merge commands pass.

Current lint status as of the Epic 8-10 replay: `npm run lint` is still nonzero because of existing repo-wide `no-explicit-any` and unused-variable violations outside the focused stabilization scope. `npm run build` must remain green; do not treat lint as a release blocker until the remaining lint debt is scheduled or explicitly waived.

## Pre-Merge Verification Commands

Run these from the repository root.

```bash
npm run lint
npm run build
npm run test:smoke
npm run test:unit
npm run test:integration
npm run test:e2e -- --grep @p0
```

Feature-specific additions:

```bash
# ConditionRouterNode changes
npm run test:e2e -- tests/e2e/STORY-005-E2E-001.spec.ts

# Export/import or data migration changes
npm run test:smoke
npm run test:e2e -- tests/e2e/REFACTOR-V3-E2E-003.spec.ts
npm run test:integration -- tests/integration/STORY-005-INT-001.test.ts

# Simulator, layout, localization tab, or undo/redo changes
npm run test:e2e
```

For a release candidate, run:

```bash
npm run lint
npm run build
npm run test:smoke
npm run test:unit
npm run test:integration
npm run test:e2e
```

## Critical-Path Manual Checklist

Use a clean browser profile or clear app local storage before the pass. Keep one small project and one multi-branch project available.

### Node Editing

| ID | Manual check | Expected result | Automated mapping |
| --- | --- | --- | --- |
| NE-01 | Create Text, Choice, Input, Scene, Event, and Condition Router nodes from the toolbar. | Each node appears once, has a stable visual type, and is selectable. | `REFACTOR-V3-SMOKE-001`, `STORY-005-UNIT-001`, `REFACTOR-V3-COMP-001` |
| NE-02 | Select a Text node, edit speaker/content in PropertyPanel, then select another node and return. | Canvas and panel show the edited values without stale data. | `REFACTOR-V3-E2E-001`, `REFACTOR-V3-E2E-002` |
| NE-03 | Edit Choice options: add an option, change option text, connect one option to a child node. | Option list and canvas edge stay synchronized. | Partial: `REFACTOR-V3-E2E-001`, `REFACTOR-V3-E2E-002` |
| NE-04 | Convert Text -> Choice -> Input -> Text from PropertyPanel. | Common fields and localization references are preserved; type-specific fields are valid. | `BUG-002-convertNodeType.test.ts` |
| NE-05 | Delete one selected node with Backspace/Delete. Repeat for each node type. | Only the selected node is removed; related localization keys are cleaned when appropriate. | Manual; see `DELETE_TEST_CASES.md` |
| NE-06 | Multi-select nodes and delete via keyboard and context menu. | Selection semantics match product decision; no deleted node reappears after selection refresh. | Manual; see `DELETE_TEST_CASES.md` |
| NE-07 | Drag a node, reload the project, then import/export it. | Position persists and no unrelated node moves. | Manual |
| NE-08 | Connect and disconnect Text, Choice option, Scene start, Event child, Input next target, and ConditionRouter targets. | Edges reflect source-specific target fields and invalid target types are blocked. | Partial: `STORY-005-E2E-001` |

### Layout

| ID | Manual check | Expected result | Automated mapping |
| --- | --- | --- | --- |
| LY-01 | Run global layout on a mixed graph with Text, Choice, Input, Scene, Event, and ConditionRouter nodes. | Nodes are readable, non-overlapping, and edges point to the right targets. | Manual |
| LY-02 | Run descendant layout from a Text node with multiple child levels. | Only descendants move; root position acts as the anchor. | Manual |
| LY-03 | Run descendant layout from an Input node whose next target is a ConditionRouter. | Router and downstream children are included in the arranged descendants. | Manual; required by `STORY-015` |
| LY-04 | Run layout on disconnected subgraphs. | All graphs remain visible; no graph collapses onto another. | Manual |
| LY-05 | Run layout on a graph with a cycle or repeated target. | The app remains responsive and does not duplicate nodes or edges. | Manual |

### Export/Import

| ID | Manual check | Expected result | Automated mapping |
| --- | --- | --- | --- |
| EI-01 | Export project JSON, clear local storage, import it back. | Nodes, positions, connections, selected state type, template name, and localization data restore. | `REFACTOR-V3-SMOKE-003`, `REFACTOR-V3-E2E-003` |
| EI-02 | Export/import a project containing Scene, Event, Input, and ConditionRouter nodes. | Every node type and type-specific field is preserved. | `REFACTOR-V3-COMP-001`, `STORY-005-INT-001` |
| EI-03 | Export runtime/game JSON for a branching project. | Schema contains expected scenes/nodes/events/localization fields and valid target references. | Partial: `STORY-005-INT-001`; add before `STORY-011` |
| EI-04 | Export CSV for dialogue/localization. | CSV contains all visible keys and values, including choice/input/condition-related text where applicable. | Manual; add before `STORY-011` or `STORY-010` |
| EI-05 | Import malformed or older JSON. | User sees a recoverable error or migration path; existing project is not silently corrupted. | Manual |

### Simulator

| ID | Manual check | Expected result | Automated mapping |
| --- | --- | --- | --- |
| SIM-01 | Start simulator from no selection, multi-selection, and one valid selected node. | Start button is disabled except for exactly one valid selected node. | Manual |
| SIM-02 | Play a Text -> Text chain using click/keyboard progression. | Dialogue widget displays localized speaker/text and advances in order. | Manual |
| SIM-03 | Play a Choice node with two branches. | Selecting each option follows the correct branch and fires selected callback display if configured. | Manual |
| SIM-04 | Play Input -> ConditionRouter -> branch. | Submitted input reaches router flow and chosen condition/default target is followed. | Manual; add before `STORY-002`, `STORY-003`, or `STORY-005` changes |
| SIM-05 | Verify onEnter, onShow, onExit, and onTrySkip event flows. | Snackbar/toast timing matches story requirements and blocks/unblocks progression correctly. | Manual |
| SIM-06 | Exit simulator and return to editor. | Editor state, selection, viewport, and unsaved edits remain intact. | Manual |

### Localization

| ID | Manual check | Expected result | Automated mapping |
| --- | --- | --- | --- |
| LOC-01 | Create Text/Choice/Input nodes and inspect generated localization keys. | Speaker/content/choice/input keys are generated once and point to visible text. | `REFACTOR-V3-INT-001` |
| LOC-02 | Edit text in PropertyPanel, then open Localization tab. | Tab shows the latest value without manual refresh. | Partial: `REFACTOR-V3-INT-001`; UI manual |
| LOC-03 | Edit a value in Localization tab, then return to the node. | Canvas and PropertyPanel reflect the updated value. | Manual; add before `STORY-010` |
| LOC-04 | Search/filter localization entries by key and value. | Results include matching keys/values and clear correctly. | Manual; required by `STORY-010` and `STORY-016` |
| LOC-05 | Delete a node and export localization CSV. | Unused keys are removed or intentionally retained according to current product rule. | `REFACTOR-V3-INT-001` |
| LOC-06 | Import/export project JSON with localization data. | Localization data survives the round trip. | `REFACTOR-V3-E2E-003`, `REFACTOR-V3-INT-001` |

### Undo/Redo

| ID | Manual check | Expected result | Automated mapping |
| --- | --- | --- | --- |
| UR-01 | Undo/redo node creation for every node type. | Node count and localization state return to the exact previous/next state. | Manual; partial localization check in `REFACTOR-V3-INT-001` |
| UR-02 | Undo/redo node deletion for single and multi-select deletion. | Deleted nodes and edges restore; redo removes the same graph again. | Manual |
| UR-03 | Undo/redo type conversion Text/Choice/Input. | Type and common fields restore without duplicate keys. | Manual; conversion itself covered by `BUG-002-convertNodeType.test.ts` |
| UR-04 | Undo/redo connection changes for Text next, Choice option, Scene start, Event child, Input next target, and ConditionRouter condition/default. | Edge and underlying target field move together. | Manual |
| UR-05 | Undo/redo text edits and localization tab edits. | Editor text and LocalizationStore remain consistent. | Partial: `REFACTOR-V3-INT-001` |
| UR-06 | Run several mixed actions, then undo all and redo all. | History order is stable and no action is skipped or duplicated. | Manual; required before `STORY-008` |

## Smallest Additional Automated Tests Before High-Risk Stories

Add only the smallest test that protects the story's main failure mode. Use Vitest for store/domain/schema logic and Playwright only when the browser workflow is the risk.

| Story | Risk | Minimal automated test to add before implementation/merge | Suggested level |
| --- | --- | --- | --- |
| `STORY-008` Undo/Redo recovery | User data loss or irreversible graph edits | One integration test that creates Text, Input, Scene, Event, and ConditionRouter nodes, performs create/delete/connect/type-convert, then verifies undo and redo restore `nodes`, target fields, and localization data. | Vitest integration |
| `STORY-011` Export schema redefinition | Runtime/project data loss | One integration test using a mixed graph fixture that exports runtime JSON and asserts schema version, scenes, events, all node types, target references, and localization keys. | Vitest integration |
| `STORY-015` Input descendant layout bug | Layout regression for Input -> ConditionRouter graphs | One unit/integration test around the layout descendant collector or runner with Input -> ConditionRouter -> Text/Choice descendants, asserting all descendants receive changed positions while the root stays anchored. | Vitest unit/integration |
| `STORY-010` Localization tab UX | Editor/tab source-of-truth drift | One component or E2E test that edits node text in the editor, opens Localization tab, edits the localized value, and verifies the node reflects the tab change. | Playwright E2E if tab behavior is DOM-heavy; otherwise Vitest component |
| `STORY-016` Localization key naming | New key scheme breaks import/export/search | One integration test that creates keys under template/scene context, exports/imports JSON, and verifies key names and lookup/search behavior survive unchanged. | Vitest integration |
| `STORY-002` or simulator changes | Branching/playback regressions | One Playwright E2E test for Text -> Choice -> Event -> Text progression and one for Input -> ConditionRouter default branch. | Playwright E2E |
| `STORY-019` Explicit end node | New node type breaks editor/export/simulator | One integration test for create/export/import and one E2E smoke that reaches the end node in simulator and exits cleanly. | Vitest integration plus Playwright E2E |
| `STORY-017` onShow chip UX | Event chip UI edits break simulator event firing | One E2E test that attaches/removes/reorders an onShow chip and starts simulator to confirm the displayed event key. | Playwright E2E |

## Regression Process

1. Identify touched areas from the PR diff and select matching checklist sections.
2. Run the pre-merge command list.
3. Run any feature-specific command and the smallest required new automated test for high-risk stories.
4. Complete the manual checklist rows for touched areas and always include `EI-01`, `LOC-06`, and `UR-06` when data persistence or history is touched.
5. Record failures with the checklist ID, reproduction steps, browser, and whether an automated test should be added.
6. Do not approve merge while Smoke, P0 E2E, or a story-specific high-risk test is failing unless a written waiver exists.

## Manual Run Record Template

```markdown
Date:
Branch/commit:
Tester:
Browser:
Commands run:

Manual sections completed:
- Node editing:
- Layout:
- Export/import:
- Simulator:
- Localization:
- Undo/redo:

Failures:
- ID:
  Steps:
  Expected:
  Actual:
  Automated follow-up:

Decision:
- [ ] Pass
- [ ] Blocked
- [ ] Waived with owner/date
```
