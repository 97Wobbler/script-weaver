# End Node Model

## Decision

STORY-019 must implement an explicit end node as a distinct node wrapper:

```ts
export interface DialogueTarget {
  targetType: "event" | "dialogue" | "condition-router" | "end";
  targetKey: string;
  description?: string;
}

export interface EndNode {
  type: "end";
  label?: string;
  description?: string;
}

export interface EndNodeWrapper extends BaseNodeWrapper {
  nodeType: "end";
  end: EndNode;
}

export type NodeWrapper =
  | EditorNodeWrapper
  | SceneNodeWrapper
  | EventNodeWrapper
  | ConditionRouterNodeWrapper
  | EndNodeWrapper;
```

End nodes are not a `Dialogue` subtype. They have no speaker, text, choices, input field, localization keys, speed, onShow, or onTrySkip behavior. Treating them as dialogue nodes would make termination look like empty dialogue content and would require many defensive checks in the editor, export, and simulator.

## Editor Contract

An end node:

- Can be created, selected, moved, copied, pasted, deleted, imported, and exported like other top-level nodes.
- Has incoming handles only. It must not expose outgoing handles.
- Can be targeted from any existing forward connection that currently targets dialogue-like continuation:
  - `TextDialogue.nextNodeKey`
  - `ChoiceDialogue.choices[*].nextNodeKey`
  - `InputDialogue.nextTarget`
  - `ConditionRouterNode.conditions[*].nextTarget`
  - `ConditionRouterNode.defaultNextTarget`
  - `EventNode.childNodeKey`
  - `SceneMeta.startNodeKey`, only if a scene intentionally starts and immediately ends.
- Should show a compact label in the property panel. The label is editor metadata and is not localization content.

The existing `nextNodeKey` fields remain strings for compatibility, but their semantic target set expands from dialogue-only to dialogue-or-end. New `DialogueTarget` fields should use `targetType: "end"` when pointing to an end node.

## Schema Contract

`DialogueTargetSchema.targetType` must include `"end"`.

Add schemas for:

```ts
EndNodeSchema = z.object({
  type: z.literal("end"),
  label: z.string().optional(),
  description: z.string().optional(),
}).passthrough();

EndNodeWrapperSchema = z.object({
  nodeKey: z.string(),
  nodeType: z.literal("end"),
  end: EndNodeSchema,
  position: PositionSchema,
  hidden: z.boolean().optional(),
}).passthrough();
```

`NodeWrapperSchema` and all v3 import/export schemas must include `EndNodeWrapperSchema`.

## Canvas Contract

Canvas needs an `EndNode` React Flow component with:

- One target handle on the left.
- No source handles.
- A visually distinct terminal treatment.
- Normal selection, drag, copy/paste, delete, context menu, and minimap behavior.

Edge generation must include links into end nodes. It must not generate links out of end nodes.

Connection handling must allow incoming connections to end nodes. For legacy `nextNodeKey` fields, storing the end node key is sufficient. For `DialogueTarget` fields, use:

```ts
{ targetType: "end", targetKey: endNodeKey }
```

## Export Contract

Game export must preserve explicit end nodes:

```json
{
  "nodes": {
    "END_001": {
      "type": "end",
      "label": "End"
    }
  }
}
```

Connections to an end node should continue to reference its exported node key through the existing field shape:

- Text: `nextNodeKey: "END_001"`
- Choice: `choices.choice_1.nextNodeKey: "END_001"`
- Input: convert `nextTarget: { targetType: "end" }` to `nextNodeKey: "END_001"` unless the runtime export format later gets a typed target field.
- Condition router: `conditions.condition_1.nextNodeKey: "END_001"` or `defaultNextNodeKey: "END_001"`.
- Event: `childNodeKey: "END_001"` means the event plays and then ends.

The exported end node is intentionally explicit even though the current runtime can also infer completion from a missing `nextNodeKey`. This gives downstream tooling a stable terminal node to inspect.

## Simulator Contract

When the simulator reaches an end node, it should:

- Log `End node reached: <nodeKey>`.
- Hide or complete the active dialogue flow without trying to resolve a next node.
- Show a clear completion state in the existing simulator surface.
- Keep the manual "simulation end" toolbar action unchanged.

Implicit termination remains valid for existing projects: a text node without `nextNodeKey`, a choice without a selected next node, or a condition router without a resolved target should still finish with the existing behavior. End nodes add an explicit path, not a hard migration requirement.

## Migration And Compatibility

No automatic migration is required for v3 files that omit end nodes. Existing projects continue to load because all end-node fields are additive.

Recommended optional migration for future tooling:

1. Find terminal dialogue paths with missing `nextNodeKey` or missing resolved target.
2. Create one end node per terminal branch or one shared end node per scene.
3. Connect terminal branches to that end node.
4. Preserve the old graph if the migration cannot infer a clean terminal branch.

Runtime compatibility:

- Importers must tolerate v3 files with no end nodes.
- Exporters must include end nodes when present.
- Validators should warn, not fail, when a graph still uses implicit termination.

## Implementation Notes For E11-02

Expected touched areas:

- `src/types/dialogue.ts`
- `src/schemas/dialogue.ts`
- `src/store/types/editorTypes.ts`
- `src/store/editorStore.ts`
- `src/store/domains/nodeOperationsDomain.ts`
- `src/components/Canvas/nodeAdapters.ts`
- `src/components/Canvas/edgeAdapters.ts`
- `src/components/Canvas/useCanvasConnections.ts`
- `src/components/Canvas/descendants.ts`
- `src/components/nodes/EndNode.tsx`
- `src/components/PropertyPanel`
- `src/components/Simulator/SimulatorContainer.tsx`
- `src/utils/importExport.ts`

Minimum tests:

- Unit: create/delete/copy/paste end node.
- Unit: connections into end nodes from text, choice, input, condition router, event, and scene.
- Integration: export/import preserves end node and incoming edges.
- Simulator: reaching an end node completes the flow.
