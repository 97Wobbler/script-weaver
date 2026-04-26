import { describe, it, expect, beforeEach } from 'vitest';
import { useEditorStore } from '@/store/editorStore';
import type { ConditionRouterNodeWrapper } from '@/types/dialogue';

/**
 * Test ID: STORY-005-UNIT-001
 * Requirement: ConditionRouterNode 노드 생성 기능
 * Test Level: Unit
 * Priority: Medium
 * Story: STORY-005
 *
 * Purpose: ConditionRouterNode 생성 메서드의 기본 동작 검증
 */
describe('STORY-005-UNIT-001: ConditionRouterNode 노드 생성', () => {
  beforeEach(() => {
    // 각 테스트 전에 스토어 초기화
    const editorStore = useEditorStore.getState();
    editorStore.resetEditor();
  });

  it('should create a ConditionRouterNode successfully', () => {
    // Given: EditorStore
    let store = useEditorStore.getState();

    // When: ConditionRouterNode 생성
    const nodeKey = store.createConditionRouterNode();

    // Re-fetch state after mutation (Zustand requires re-fetch for latest state)
    store = useEditorStore.getState();

    // Then: 노드가 생성되고 스토어에 저장됨
    expect(nodeKey).toBeDefined();
    expect(nodeKey).toMatch(/^node_\d+_[a-z0-9]{5}$/); // node_timestamp_random5

    const nodes = store.nodes;
    expect(nodes[nodeKey]).toBeDefined();
    expect(nodes[nodeKey].nodeType).toBe('condition-router');

    const routerNode = nodes[nodeKey] as ConditionRouterNodeWrapper;
    expect(routerNode.router).toBeDefined();
    expect(routerNode.router.type).toBe('condition-router');
    const conditions = Object.values(routerNode.router.conditions);
    expect(conditions).toHaveLength(2);
    expect(conditions).toEqual([
      { description: '', nextTarget: { targetType: 'dialogue', targetKey: '' } },
      { description: '', nextTarget: { targetType: 'dialogue', targetKey: '' } },
    ]);
    expect(routerNode.router.defaultNextTarget).toBeUndefined();
  });

  it('should generate unique node keys for multiple ConditionRouterNodes', () => {
    // Given: EditorStore
    let store = useEditorStore.getState();

    // When: 여러 ConditionRouterNode 생성
    const key1 = store.createConditionRouterNode();
    const key2 = store.createConditionRouterNode();
    const key3 = store.createConditionRouterNode();

    // Re-fetch state after mutations
    store = useEditorStore.getState();

    // Then: 각 노드 키가 고유함
    expect(key1).not.toBe(key2);
    expect(key2).not.toBe(key3);
    expect(key1).not.toBe(key3);

    // 모든 노드가 nodes에 저장됨
    const nodes = store.nodes;
    expect(nodes[key1]).toBeDefined();
    expect(nodes[key2]).toBeDefined();
    expect(nodes[key3]).toBeDefined();
  });

  it('should create ConditionRouterNode with correct position', () => {
    // Given: EditorStore
    let store = useEditorStore.getState();

    // When: ConditionRouterNode 생성
    const nodeKey = store.createConditionRouterNode();

    // Re-fetch state after mutation
    store = useEditorStore.getState();

    // Then: position이 설정됨
    const nodes = store.nodes;
    const routerNode = nodes[nodeKey] as ConditionRouterNodeWrapper;
    
    expect(routerNode.position).toBeDefined();
    expect(typeof routerNode.position.x).toBe('number');
    expect(typeof routerNode.position.y).toBe('number');
    // position은 음수일 수도 있음 (레이아웃에 따라)
  });

  it('should create ConditionRouterNode with default blank conditions initially', () => {
    // Given: EditorStore
    let store = useEditorStore.getState();

    // When: ConditionRouterNode 생성
    const nodeKey = store.createConditionRouterNode();

    // Re-fetch state after mutation
    store = useEditorStore.getState();

    // Then: 초기 조건 편집을 바로 시작할 수 있도록 빈 조건 2개가 생성됨
    const nodes = store.nodes;
    const routerNode = nodes[nodeKey] as ConditionRouterNodeWrapper;

    const conditionEntries = Object.entries(routerNode.router.conditions);
    expect(conditionEntries).toHaveLength(2);
    conditionEntries.forEach(([conditionKey, condition], index) => {
      expect(conditionKey).toContain(`_${index + 1}`);
      expect(condition).toEqual({
        description: '',
        nextTarget: {
          targetType: 'dialogue',
          targetKey: '',
        },
      });
    });
  });

  it('should create ConditionRouterNode with hidden property', () => {
    // Given: EditorStore
    let store = useEditorStore.getState();

    // When: ConditionRouterNode 생성
    const nodeKey = store.createConditionRouterNode();

    // Re-fetch state after mutation
    store = useEditorStore.getState();

    // Then: hidden 속성이 존재 (기본값 false)
    const nodes = store.nodes;
    const routerNode = nodes[nodeKey] as ConditionRouterNodeWrapper;
    
    expect(routerNode.hidden).toBeDefined();
    expect(routerNode.hidden).toBe(false);
  });
});
