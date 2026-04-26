import { describe, it, expect, beforeEach } from 'vitest';
import { useEditorStore } from '@/store/editorStore';
import type {
  ConditionRouterNodeWrapper,
  EditorNodeWrapper,
  EventNodeWrapper,
  InputDialogue,
  NodeWrapper,
} from '@/types/dialogue';

/**
 * Test ID: STORY-015-INT-001
 * Requirement: InputDialogue descendant layout traverses ConditionRouter targets
 * Test Level: Integration
 * Priority: High
 * Story: STORY-015
 */
describe('STORY-015-INT-001: Input descendant layout through ConditionRouterNode', () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
  });

  it('arranges condition-router dialogue and event descendants from input.nextTarget', async () => {
    let store = useEditorStore.getState();

    const inputKey = store.createInputNode('비밀번호를 입력하세요', 'NPC');
    const routerKey = store.createConditionRouterNode();
    const successKey = store.createTextNode('정답입니다', 'NPC');
    const eventKey = store.createEventNode('unlock_door', '문 열기');
    const afterEventKey = store.createTextNode('문이 열렸습니다', 'NPC');

    useEditorStore.setState((state) => {
      const inputNode = state.nodes[inputKey] as EditorNodeWrapper;
      const routerNode = state.nodes[routerKey] as ConditionRouterNodeWrapper;
      const eventNode = state.nodes[eventKey] as EventNodeWrapper;

      const nodes: Record<string, NodeWrapper> = {
        ...state.nodes,
        [inputKey]: {
          ...inputNode,
          position: { x: 0, y: 0 },
          dialogue: {
            ...inputNode.dialogue,
            nextTarget: {
              targetType: 'condition-router',
              targetKey: routerKey,
            },
          } as InputDialogue,
        },
        [routerKey]: {
          ...routerNode,
          position: { x: 1000, y: 1000 },
          router: {
            ...routerNode.router,
            conditions: {
              success: {
                description: '입력값이 정답이면',
                nextTarget: {
                  targetType: 'dialogue',
                  targetKey: successKey,
                },
              },
            },
            defaultNextTarget: {
              targetType: 'event',
              targetKey: eventKey,
            },
          },
        },
        [successKey]: {
          ...state.nodes[successKey],
          position: { x: 1100, y: 1000 },
        },
        [eventKey]: {
          ...eventNode,
          position: { x: 1200, y: 1000 },
          childNodeKey: afterEventKey,
        },
        [afterEventKey]: {
          ...state.nodes[afterEventKey],
          position: { x: 1300, y: 1000 },
        },
      };

      return {
        ...state,
        nodes,
      };
    });

    const before = useEditorStore.getState().nodes;

    await useEditorStore.getState().arrangeSelectedNodeDescendants(inputKey, true);

    store = useEditorStore.getState();

    expect(store.nodes[routerKey].position).not.toEqual(before[routerKey].position);
    expect(store.nodes[successKey].position).not.toEqual(before[successKey].position);
    expect(store.nodes[eventKey].position).not.toEqual(before[eventKey].position);
    expect(store.nodes[afterEventKey].position).not.toEqual(before[afterEventKey].position);

    const inputNode = store.nodes[inputKey] as EditorNodeWrapper;
    expect(inputNode.dialogue.type).toBe('input');
    expect((inputNode.dialogue as InputDialogue).nextTarget?.targetKey).toBe(routerKey);
    expect(store.nodes[routerKey].nodeType).toBe('condition-router');
  });
});
