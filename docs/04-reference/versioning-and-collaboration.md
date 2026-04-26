# Versioning and Collaboration

## Scope

This document describes how ScriptWeaver currently saves project data and how a future version/snapshot and collaboration model should build on it. It is design reference only. It does not require a backend, real-time transport, or collaborative editing implementation.

## Current Data Boundaries

ScriptWeaver currently has two separate persistence surfaces.

### JSON Export and Import

`src/utils/importExport.ts` owns portable file export/import. The current project export is `ScriptWeaverExportV3`:

```ts
{
  version: "3.0.0",
  templateName: string,
  nodes: Record<string, NodeWrapper>,
  localizationData: Record<string, string>,
  metadata: {
    exportedAt: string,
    totalNodes: number,
    totalKeys: number
  }
}
```

`src/store/domains/projectDomain.ts` exports this data from `state.nodes`, `state.templateName`, and `LocalizationStore.exportLocalizationData()`. Import accepts:

- v3 node-based exports (`version === "3.0.0"` and `nodes`).
- v2 exports with `templateData` and `localizationData`.
- legacy template-only data, which is migrated through the existing migration utilities.

Import replaces the editor project state, resets selection, starts a new undo history entry, and imports localization data into `LocalizationStore`. The export metadata is descriptive only. It is not a version identity, parent pointer, change record, lock, or collaboration session marker.

Current import should therefore be treated as an explicit whole-project replace operation. It is not a patch, merge, or incremental update.

### localStorage Persistence

`src/store/editorStore.ts` uses Zustand `persist` with key `script-weaver-editor` and version `1`. It stores the editor state for browser reload recovery. Rehydration repairs `selectedNodeKeys` back into a `Set` and reconnects `LocalizationStore` to the editor store.

`src/store/localizationStore.ts` separately persists localization data under `script-weaver-localization`. `src/utils/storageManager.ts` reports the combined localStorage size, can trim editor history to the latest 10 entries, and can reset both stores after writing a backup JSON file.

localStorage is therefore an autosave/cache boundary, not a shareable project history. It may contain UI state, undo history, and local-only recovery details that should not become the canonical project version model.

The current persisted editor state also contains compatibility fields such as legacy scene/event maps in addition to the canonical `nodes` map. Future version records should be generated from the normalized export payload, not by copying browser persistence wholesale.

## Future Project Snapshot Model

A future snapshot should be a durable project version object, separate from the current JSON export payload. It can embed or reference the current export shape as its content, but it needs additional identity and lineage metadata.

Recommended shape:

```ts
interface ProjectSnapshot {
  snapshotId: string;
  projectId: string;
  schemaVersion: "1.0.0";
  contentVersion: "3.0.0";
  createdAt: string;
  createdBy: {
    userId: string;
    displayName?: string;
  };
  parentSnapshotIds: string[];
  baseSnapshotId?: string;
  title?: string;
  message?: string;
  tags?: string[];
  contentHash: string;
  content: ScriptWeaverExportV3;
  stats: {
    totalNodes: number;
    totalKeys: number;
  };
}
```

Rules:

- `snapshotId` identifies one immutable saved version.
- `projectId` groups snapshots from the same project.
- `schemaVersion` versions the snapshot wrapper, while `contentVersion` tracks the embedded ScriptWeaver export format.
- `parentSnapshotIds` supports linear history and future merge commits.
- `baseSnapshotId` records the common ancestor used for conflict detection when saving or merging.
- `contentHash` enables duplicate detection and integrity checks.
- `content` should use the same normalized project payload as JSON export, not localStorage state.

The current `ScriptWeaverExportV3.metadata.exportedAt` remains useful for file export diagnostics, but future snapshot identity must come from the wrapper metadata above.

## File and Git Workflows

Current JSON exports already map cleanly to file-based workflows:

- A user exports a `.json` file as a portable project copy.
- A user imports that file to replace the current editor project.
- Git can diff and store these files because they are plain JSON.

Recommended conventions for Git use:

- Store one canonical project export file per project, for example `projects/{projectId}.scriptweaver.json`.
- Keep formatting deterministic with two-space JSON output.
- Treat `nodes` and `localizationData` as the reviewable content.
- Ignore localStorage dumps except for emergency support because they include browser recovery state rather than canonical project data.
- Prefer stable node keys and localization keys because Git diffs and future merges depend on those identities.
- Review graph-reference changes carefully. Small string edits to `nextNodeKey`, event child links, condition-router targets, or scene starts can change runtime flow even when node bodies are unchanged.

Snapshot files can be layered on top without changing the current export contract:

- `project.scriptweaver.json`: current portable export.
- `snapshots/{snapshotId}.snapshot.json`: immutable wrapper containing `ProjectSnapshot`.
- Git commits can represent repository-level history, while `ProjectSnapshot` represents application-level history and merge ancestry.

## Collaboration Constraints

Real collaboration should be explicit about session ownership and conflict boundaries. Until a backend exists, imported files should be treated as whole-project replacements.

### Sessions

A collaboration session should identify:

- `sessionId`
- `projectId`
- `userId`
- `baseSnapshotId`
- client clock metadata for diagnostics only
- last acknowledged snapshot or operation id

The base snapshot matters more than timestamps. It tells the system which version the user edited from and enables three-way comparison.

### Locks

Locks should be advisory first and scoped as narrowly as the editor model allows:

- project lock: maintenance or migration operations only
- scene lock: one user is actively restructuring a scene
- node lock: one user is editing a specific node body or routing field
- localization key lock: one user is editing a text value shared by one or more nodes

Locks need owner, scope, acquired time, heartbeat expiry, and optional reason. Expired locks must not silently discard work; they only allow another user to proceed with conflict checks.

### Conflicts

Conflict detection should operate on stable identities:

- node key for node additions, deletes, moves, and dialogue field edits
- localization key for text changes
- scene key and `startNodeKey` for scene routing
- edge-like references such as `nextNodeKey`, choice targets, event child links, and condition-router targets

High-risk conflicts include:

- one user deletes a node while another edits or links to it
- two users change the same dialogue field or localization key differently
- two users change scene start or routing from the same source node
- one user renames or regenerates keys while another edits references
- imported JSON replaces a project whose local base snapshot is different

### Merge Strategy

The preferred future merge is a three-way merge:

1. Load `baseSnapshot`, local changes, and incoming changes.
2. Merge independent node additions by node key.
3. Merge field-level edits when only one side changed from base.
4. Merge localization key edits when only one side changed from base.
5. Preserve references only when target keys still exist after merge.
6. Produce explicit conflicts for same-field edits, delete-vs-edit, delete-vs-reference, and incompatible routing changes.

Automatic merge should be conservative. It may merge independent additions and non-overlapping field edits, but it should require user resolution for structural graph conflicts because invalid dialogue routing is worse than a blocked save.

Conflict records should include:

```ts
interface MergeConflict {
  conflictId: string;
  scope: "project" | "scene" | "node" | "localization";
  key: string;
  fieldPath?: string;
  baseValue: unknown;
  localValue: unknown;
  incomingValue: unknown;
  reason: string;
}
```

After conflict resolution, the resulting snapshot should list both parent snapshots so application history records that a merge occurred.

## Non-Goals

- Do not persist collaboration state in the current JSON export metadata.
- Do not treat localStorage history as project version history.
- Do not implement operational transform or CRDT behavior until the graph conflict model is defined.
- Do not add backend APIs, sockets, presence, or lock services as part of this design note.
