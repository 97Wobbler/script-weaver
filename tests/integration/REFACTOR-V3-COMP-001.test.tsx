import { describe, it, expect, beforeEach } from 'vitest';
import { useEditorStore } from '@/store/editorStore';
import type { EventNodeWrapper, SceneNodeWrapper } from '@/types/dialogue';

/**
 * Test ID: REFACTOR-V3-COMP-001
 * Requirement: 씬/이벤트 노드 렌더링
 * Test Level: Component
 * Priority: P0
 * Risk Link: R-006
 * Notes: v3.0 새 노드 타입 렌더링 검증
 *
 * Purpose: v3.0에서 추가된 SceneNode, EventNode 타입이 올바르게 렌더링되는지 검증
 * Critical: 노드 타입별 참조 누락으로 연결 끊김 방지
 */
describe('REFACTOR-V3-COMP-001: 씬/이벤트 노드 렌더링', () => {
  beforeEach(() => {
    // 각 테스트 전에 스토어 초기화
    const editorStore = useEditorStore.getState();
    editorStore.resetEditor();
  });

  describe('씬 노드 (SceneNode)', () => {
    it('씬 노드 생성 시 nodes에 올바르게 저장', () => {
      // Given: EditorStore
      const store = useEditorStore.getState();

      // When: 씬 노드 생성
      const sceneNodeKey = store.createSceneNode('opening_scene', '오프닝 씬');

      // Then: nodes에 SceneNode가 저장됨
      const nodes = useEditorStore.getState().nodes;
      expect(nodes[sceneNodeKey]).toBeDefined();
      expect(nodes[sceneNodeKey].nodeType).toBe('scene');

      const sceneNode = nodes[sceneNodeKey] as SceneNodeWrapper;
      expect(sceneNode.scene).toBeDefined();
      expect(sceneNode.scene.key).toBe('opening_scene');
      expect(sceneNode.scene.description).toBe('오프닝 씬');
    });

    it('씬 노드 수정 시 데이터 업데이트', () => {
      // Given: 씬 노드 생성
      const store = useEditorStore.getState();
      const sceneNodeKey = store.createSceneNode('test_scene', '초기 설명');

      // When: 씬 노드 수정
      store.updateSceneNode(sceneNodeKey, 'test_scene_updated', '수정된 설명');

      // Then: 데이터가 업데이트됨
      const nodes = useEditorStore.getState().nodes;
      const sceneNode = nodes[sceneNodeKey] as SceneNodeWrapper;

      expect(sceneNode.scene.key).toBe('test_scene_updated');
      expect(sceneNode.scene.description).toBe('수정된 설명');
    });

    it('씬 노드와 대화 노드 연결', () => {
      // Given: 씬 노드와 대화 노드 생성
      const store = useEditorStore.getState();
      const sceneNodeKey = store.createSceneNode('scene1', '씬 1');
      const dialogueNodeKey = store.createTextNode('첫 대사', '주인공');

      // When: 씬 노드를 대화 노드에 연결
      store.connectSceneToDialogue(sceneNodeKey, dialogueNodeKey);

      // Then: 연결이 저장됨
      const nodes = useEditorStore.getState().nodes;
      const sceneNode = nodes[sceneNodeKey] as SceneNodeWrapper;

      expect(sceneNode.scene.startNodeKey).toBe(dialogueNodeKey);
    });

    it('씬 노드 삭제 시 nodes에서 제거', () => {
      // Given: 씬 노드 생성
      const store = useEditorStore.getState();
      const sceneNodeKey = store.createSceneNode('temp_scene', '임시 씬');

      const nodesBefore = { ...useEditorStore.getState().nodes };
      expect(nodesBefore[sceneNodeKey]).toBeDefined();

      // When: 씬 노드 삭제
      store.deleteSceneNode(sceneNodeKey);

      // Then: nodes에서 제거됨
      const nodesAfter = useEditorStore.getState().nodes;
      expect(nodesAfter[sceneNodeKey]).toBeUndefined();
    });
  });

  describe('이벤트 노드 (EventNode)', () => {
    it('이벤트 노드 생성 시 nodes에 올바르게 저장', () => {
      // Given: EditorStore
      const store = useEditorStore.getState();

      // When: 이벤트 노드 생성
      const eventNodeKey = store.createEventNode('on_enter_event', 'onEnter');

      // Then: nodes에 EventNode가 저장됨
      const nodes = useEditorStore.getState().nodes;
      expect(nodes[eventNodeKey]).toBeDefined();
      expect(nodes[eventNodeKey].nodeType).toBe('event');

      const eventNode = nodes[eventNodeKey] as EventNodeWrapper;
      expect(eventNode.event).toBeDefined();
      expect(eventNode.event.eventKey).toBe('on_enter_event');
    });

    it('이벤트 노드 수정 시 데이터 업데이트', () => {
      // Given: 이벤트 노드 생성
      const store = useEditorStore.getState();
      const eventNodeKey = store.createEventNode('test_event', 'onShow');

      // When: 이벤트 노드 수정
      store.updateEventNode(eventNodeKey, 'test_event_updated', 'onExit');

      // Then: 데이터가 업데이트됨
      const nodes = useEditorStore.getState().nodes;
      const eventNode = nodes[eventNodeKey] as EventNodeWrapper;

      expect(eventNode.event.eventKey).toBe('test_event_updated');
    });

    it('모든 이벤트 타입 생성 가능', () => {
      // Given: EditorStore
      const store = useEditorStore.getState();

      // When: 각 이벤트 타입 생성
      const eventTypes = ['onEnter', 'onShow', 'onTrySkip', 'onExit'] as const;
      const eventNodeKeys: string[] = [];

      eventTypes.forEach((eventType, index) => {
        const eventNodeKey = store.createEventNode(`event_${index}`, eventType);
        eventNodeKeys.push(eventNodeKey);
      });

      // Then: 모든 이벤트 노드가 올바르게 생성됨
      const nodes = useEditorStore.getState().nodes;

      eventTypes.forEach((eventType, index) => {
        const eventNode = nodes[eventNodeKeys[index]] as EventNodeWrapper;
        expect(eventNode).toBeDefined();
        expect(eventNode.nodeType).toBe('event');
        expect(eventNode.event.description).toBe(eventType);
      });
    });

    it('이벤트 노드 삭제 시 nodes에서 제거', () => {
      // Given: 이벤트 노드 생성
      const store = useEditorStore.getState();
      const eventNodeKey = store.createEventNode('temp_event', 'onEnter');

      const nodesBefore = { ...useEditorStore.getState().nodes };
      expect(nodesBefore[eventNodeKey]).toBeDefined();

      // When: 이벤트 노드 삭제
      store.deleteEventNode(eventNodeKey);

      // Then: nodes에서 제거됨
      const nodesAfter = useEditorStore.getState().nodes;
      expect(nodesAfter[eventNodeKey]).toBeUndefined();
    });
  });

  describe('혼합 노드 타입 처리', () => {
    it('대화, 씬, 이벤트 노드가 모두 nodes에 공존', () => {
      // Given: EditorStore
      const store = useEditorStore.getState();

      // When: 각 타입의 노드 생성
      const dialogueKey = store.createTextNode('대화 내용', '화자');
      const sceneKey = store.createSceneNode('scene1', '씬 1');
      const eventKey = store.createEventNode('event1', 'onEnter');

      // Then: 모든 노드가 nodes에 저장되고 타입이 올바름
      const nodes = useEditorStore.getState().nodes;

      expect(nodes[dialogueKey]).toBeDefined();
      expect(nodes[dialogueKey].nodeType).toBe('dialogue');

      expect(nodes[sceneKey]).toBeDefined();
      expect(nodes[sceneKey].nodeType).toBe('scene');

      expect(nodes[eventKey]).toBeDefined();
      expect(nodes[eventKey].nodeType).toBe('event');
    });

    it('Export/Import 시 모든 노드 타입 보존', () => {
      // Given: 각 타입의 노드 생성
      const store = useEditorStore.getState();

      const dialogueKey = store.createTextNode('내용', '화자');
      const sceneKey = store.createSceneNode('scene1', '씬');
      const eventKey = store.createEventNode('event1', 'onShow');

      // When: Export → Import
      const exportedJSON = store.exportToJSON();
      store.resetEditor();
      store.importFromJSON(exportedJSON);

      // Then: 모든 노드 타입이 보존됨
      const nodes = useEditorStore.getState().nodes;

      expect(nodes[dialogueKey]).toBeDefined();
      expect(nodes[dialogueKey].nodeType).toBe('dialogue');

      expect(nodes[sceneKey]).toBeDefined();
      expect(nodes[sceneKey].nodeType).toBe('scene');

      expect(nodes[eventKey]).toBeDefined();
      expect(nodes[eventKey].nodeType).toBe('event');
    });

    it('각 노드 타입이 고유한 position과 hidden 속성 보유', () => {
      // Given: 각 타입의 노드 생성
      const store = useEditorStore.getState();

      const dialogueKey = store.createTextNode('내용', '화자');
      const sceneKey = store.createSceneNode('scene1', '씬');
      const eventKey = store.createEventNode('event1', 'onEnter');

      // Then: 모든 노드가 position과 hidden 속성을 가짐
      const nodes = useEditorStore.getState().nodes;

      expect(nodes[dialogueKey].position).toBeDefined();
      expect(nodes[dialogueKey].hidden).toBeDefined();

      expect(nodes[sceneKey].position).toBeDefined();
      expect(nodes[sceneKey].hidden).toBeDefined();

      expect(nodes[eventKey].position).toBeDefined();
      expect(nodes[eventKey].hidden).toBeDefined();
    });
  });
});
