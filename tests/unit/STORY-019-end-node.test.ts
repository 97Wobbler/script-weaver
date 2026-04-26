import { beforeEach, describe, expect, it } from 'vitest';
import { useEditorStore } from '@/store/editorStore';
import { exportToGameJSON } from '@/utils/importExport';
import type {
  ConditionRouterNodeWrapper,
  EditorNodeWrapper,
  EndNodeWrapper,
  EventNodeWrapper,
  InputDialogue,
  NodeWrapper,
} from '@/types/dialogue';

describe('STORY-019: explicit end node', () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
  });

  it('creates, updates, copies, pastes, and deletes an end node', () => {
    let store = useEditorStore.getState();
    const endKey = store.createEndNode('Complete', 'Scenario complete');

    store = useEditorStore.getState();
    expect(store.nodes[endKey].nodeType).toBe('end');
    expect((store.nodes[endKey] as EndNodeWrapper).end).toMatchObject({
      type: 'end',
      label: 'Complete',
      description: 'Scenario complete',
    });

    store.updateEndNode(endKey, 'Done', 'Updated');
    store = useEditorStore.getState();
    expect((store.nodes[endKey] as EndNodeWrapper).end.label).toBe('Done');

    store.setSelectedNode(endKey);
    store.copySelectedNodes();
    store.pasteNodes({ x: 400, y: 100 });
    store = useEditorStore.getState();
    const endNodes = Object.values(store.nodes).filter((node) => node.nodeType === 'end');
    expect(endNodes).toHaveLength(2);

    store.deleteEndNode(endKey);
    store = useEditorStore.getState();
    expect(store.nodes[endKey]).toBeUndefined();
  });

  it('supports incoming links from text, input, condition router, event, and scene nodes', () => {
    const store = useEditorStore.getState();
    const textKey = store.createTextNode('bye', 'npc');
    const inputKey = store.createInputNode('answer', 'npc');
    const routerKey = store.createConditionRouterNode();
    const eventKey = store.createEventNode('finish_event', 'finish');
    const sceneKey = store.createSceneNode('scene_end', 'ends immediately');
    const endKey = store.createEndNode('End', '');

    store.connectNodes(textKey, endKey);
    store.updateDialogue(inputKey, {
      nextTarget: {
        targetType: 'end',
        targetKey: endKey,
      },
    } as Partial<InputDialogue>);
    store.connectSceneToDialogue(sceneKey, endKey);

    useEditorStore.setState((state) => {
      const routerNode = state.nodes[routerKey] as ConditionRouterNodeWrapper;
      const eventNode = state.nodes[eventKey] as EventNodeWrapper;
      const firstConditionKey = Object.keys(routerNode.router.conditions)[0];
      const nodes: Record<string, NodeWrapper> = {
        ...state.nodes,
        [routerKey]: {
          ...routerNode,
          router: {
            ...routerNode.router,
            conditions: {
              ...routerNode.router.conditions,
              [firstConditionKey]: {
                ...routerNode.router.conditions[firstConditionKey],
                nextTarget: {
                  targetType: 'end',
                  targetKey: endKey,
                },
              },
            },
            defaultNextTarget: {
              targetType: 'end',
              targetKey: endKey,
            },
          },
        },
        [eventKey]: {
          ...eventNode,
          childNodeKey: endKey,
        },
      };

      return {
        ...state,
        nodes,
      };
    });

    const nodes = useEditorStore.getState().nodes;
    expect((nodes[textKey] as EditorNodeWrapper).dialogue.type).toBe('text');
    expect(((nodes[textKey] as EditorNodeWrapper).dialogue as { nextNodeKey?: string }).nextNodeKey).toBe(endKey);
    expect(((nodes[inputKey] as EditorNodeWrapper).dialogue as InputDialogue).nextTarget).toEqual({
      targetType: 'end',
      targetKey: endKey,
    });
    expect((nodes[sceneKey] as { scene: { startNodeKey?: string } }).scene.startNodeKey).toBe(endKey);
    expect((nodes[eventKey] as EventNodeWrapper).childNodeKey).toBe(endKey);
    expect((nodes[routerKey] as ConditionRouterNodeWrapper).router.defaultNextTarget?.targetKey).toBe(endKey);
  });

  it('preserves end nodes through project and game export', () => {
    let store = useEditorStore.getState();
    const textKey = store.createTextNode('bye', 'npc');
    const endKey = store.createEndNode('Finished', 'terminal');
    store.connectNodes(textKey, endKey);

    store = useEditorStore.getState();
    const projectJSON = store.exportToJSON();
    store.importFromJSON(projectJSON);
    store = useEditorStore.getState();

    expect(store.nodes[endKey].nodeType).toBe('end');

    const game = JSON.parse(exportToGameJSON(store.nodes));
    expect(game.nodes[endKey]).toEqual({
      type: 'end',
      label: 'Finished',
      description: 'terminal',
    });
    const exportedTextNode = Object.values(game.nodes).find(
      (node) => (node as { type?: string }).type === 'text'
    ) as { nextNodeKey?: string };
    expect(exportedTextNode.nextNodeKey).toBe(endKey);
  });
});
