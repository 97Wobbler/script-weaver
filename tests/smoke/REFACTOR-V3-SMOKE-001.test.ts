import { describe, it, expect } from 'vitest';
import { useEditorStore } from '@/store/editorStore';

/**
 * Test ID: REFACTOR-V3-SMOKE-001
 * Requirement: 노드 생성 가능 여부
 * Test Level: Unit (Smoke)
 * Priority: P0-Smoke
 * Execution Time: 30s
 *
 * Purpose: 빌드 차단 이슈 조기 발견 - 기본 노드 생성 기능 검증
 */
describe('REFACTOR-V3-SMOKE-001: 노드 생성 가능 여부', () => {
  it('should create a text node successfully', () => {
    let store = useEditorStore.getState();

    // When: 텍스트 노드 생성
    const nodeKey = store.createTextNode('Hello', 'NPC');

    // Re-fetch state after mutation (Zustand requires re-fetch for latest state)
    store = useEditorStore.getState();

    // Then: 노드가 생성되고 스토어에 저장됨
    expect(nodeKey).toBeDefined();
    expect(nodeKey).toMatch(/^node_\d+_[a-z0-9]{5}$/); // node_timestamp_random5

    const nodes = store.nodes;
    expect(nodes[nodeKey]).toBeDefined();
    expect(nodes[nodeKey].nodeType).toBe('dialogue');
  });

  it('should create a choice node successfully', () => {
    let store = useEditorStore.getState();

    // When: 선택지 노드 생성
    const nodeKey = store.createChoiceNode('Choose', 'NPC');

    // Re-fetch state after mutation
    store = useEditorStore.getState();

    // Then: 노드가 생성되고 스토어에 저장됨
    expect(nodeKey).toBeDefined();
    expect(nodeKey).toMatch(/^node_\d+_[a-z0-9]{5}$/); // node_timestamp_random5

    const nodes = store.nodes;
    expect(nodes[nodeKey]).toBeDefined();
    expect(nodes[nodeKey].nodeType).toBe('dialogue');
  });

  it('should generate unique node keys', () => {
    const store = useEditorStore.getState();

    // When: 여러 노드 생성
    const key1 = store.createTextNode('Test 1');
    const key2 = store.createTextNode('Test 2');
    const key3 = store.createChoiceNode('Test 3');

    // Then: 각 노드 키가 고유함
    expect(key1).not.toBe(key2);
    expect(key2).not.toBe(key3);
    expect(key1).not.toBe(key3);
  });

  it('should create an end node successfully', () => {
    let store = useEditorStore.getState();
    const nodeKey = store.createEndNode('End');
    store = useEditorStore.getState();

    expect(nodeKey).toBeDefined();
    expect(store.nodes[nodeKey].nodeType).toBe('end');
  });
});
