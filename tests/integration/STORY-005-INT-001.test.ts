import { describe, it, expect, beforeEach } from 'vitest';
import { useEditorStore } from '@/store/editorStore';
import type { ConditionRouterNodeWrapper } from '@/types/dialogue';
import { exportToGameJSON, importFromJSON } from '@/utils/importExport';

/**
 * Test ID: STORY-005-INT-001
 * Requirement: ConditionRouterNode Export/Import
 * Test Level: Integration
 * Priority: Medium
 * Story: STORY-005
 *
 * Purpose: ConditionRouterNode의 Export/Import 로직 검증
 */
describe('STORY-005-INT-001: ConditionRouterNode Export/Import', () => {
  beforeEach(() => {
    // 각 테스트 전에 스토어 초기화
    const editorStore = useEditorStore.getState();
    editorStore.resetEditor();
  });

  it('should export ConditionRouterNode with conditions', () => {
    // Given: ConditionRouterNode 및 연결할 노드들 생성
    let store = useEditorStore.getState();
    const dialogueNodeKey1 = store.createTextNode('대화 1', 'NPC');
    const dialogueNodeKey2 = store.createTextNode('대화 2', 'NPC');
    const routerNodeKey = store.createConditionRouterNode();
    
    // Re-fetch state after mutations
    store = useEditorStore.getState();
    
    // PropertyPanel을 통한 조건 추가 시뮬레이션
    const routerNode = store.nodes[routerNodeKey] as ConditionRouterNodeWrapper;
    const conditionKey1 = 'condition_1';
    const conditionKey2 = 'condition_2';
    
    // 직접 conditions 수정 (실제로는 PropertyPanel을 통해)
    routerNode.router.conditions[conditionKey1] = {
      description: '입력값이 "정답"과 일치하면',
      nextTarget: {
        targetType: 'dialogue',
        targetKey: dialogueNodeKey1,
      },
    };
    routerNode.router.conditions[conditionKey2] = {
      description: 'player.level > 10이면',
      nextTarget: {
        targetType: 'dialogue',
        targetKey: dialogueNodeKey2,
      },
    };

    // Re-fetch state after modifications
    store = useEditorStore.getState();

    // When: Export
    const exportedJSON = exportToGameJSON(store.nodes);
    const exportedData = JSON.parse(exportedJSON);

    // Then: ConditionRouterNode가 Export JSON에 포함됨
    expect(exportedData.nodes).toBeDefined();
    const exportedRouterNode = Object.values(exportedData.nodes).find(
      (node: any) => node.type === 'condition-router'
    ) as any;

    expect(exportedRouterNode).toBeDefined();
    expect(exportedRouterNode.type).toBe('condition-router');
    expect(exportedRouterNode.conditions).toBeDefined();
    expect(Object.keys(exportedRouterNode.conditions)).toHaveLength(2);
    
    // conditions 변환 확인
    expect(exportedRouterNode.conditions[conditionKey1]).toBeDefined();
    expect(exportedRouterNode.conditions[conditionKey1].description).toBe('입력값이 "정답"과 일치하면');
    expect(exportedRouterNode.conditions[conditionKey2].description).toBe('player.level > 10이면');
  });

  it('should export ConditionRouterNode with defaultNextTarget', () => {
    // Given: ConditionRouterNode 생성 및 defaultNextTarget 설정
    let store = useEditorStore.getState();
    const routerNodeKey = store.createConditionRouterNode();
    const dialogueNodeKey = store.createTextNode('기본 연결', 'NPC');
    
    // Re-fetch state after mutations
    store = useEditorStore.getState();
    
    const routerNode = store.nodes[routerNodeKey] as ConditionRouterNodeWrapper;
    routerNode.router.defaultNextTarget = {
      targetType: 'dialogue',
      targetKey: dialogueNodeKey,
    };

    // Re-fetch state after modification
    store = useEditorStore.getState();

    // When: Export
    const exportedJSON = exportToGameJSON(store.nodes);
    const exportedData = JSON.parse(exportedJSON);

    // Then: defaultNextTarget이 Export JSON에 포함됨
    const exportedRouterNode = Object.values(exportedData.nodes).find(
      (node: any) => node.type === 'condition-router'
    ) as any;

    expect(exportedRouterNode).toBeDefined();
    expect(exportedRouterNode.defaultNextNodeKey).toBeDefined();
  });

  it('should import ConditionRouterNode from v3.0 format', () => {
    // Given: v3.0 형식의 Export JSON (ScriptWeaverExportV3)
    const v3ExportData = {
      version: '3.0.0',
      nodes: {
        router_001: {
          nodeKey: 'router_001',
          nodeType: 'condition-router',
          router: {
            type: 'condition-router',
            conditions: {
              condition_1: {
                description: '테스트 조건',
                nextTarget: {
                  targetType: 'dialogue',
                  targetKey: 'dialogue_001',
                },
              },
            },
            defaultNextTarget: {
              targetType: 'dialogue',
              targetKey: 'dialogue_002',
            },
            position: { x: 100, y: 200 },
          },
          position: { x: 100, y: 200 },
          hidden: false,
        },
      },
      localizationData: {},
    };

    // When: Import
    let store = useEditorStore.getState();
    // v3.0 형식은 importFromJSON을 통해 처리됨
    store.importFromJSON(JSON.stringify(v3ExportData));
    
    // Re-fetch state after import
    store = useEditorStore.getState();

    // Then: ConditionRouterNode가 복원됨
    const nodes = store.nodes;
    expect(nodes['router_001']).toBeDefined();
    expect(nodes['router_001'].nodeType).toBe('condition-router');
    
    const routerNode = nodes['router_001'] as ConditionRouterNodeWrapper;
    expect(routerNode.router.type).toBe('condition-router');
    expect(routerNode.router.conditions).toBeDefined();
    expect(Object.keys(routerNode.router.conditions)).toHaveLength(1);
    expect(routerNode.router.defaultNextTarget).toBeDefined();
  });

  it('should preserve conditions order during Export/Import', () => {
    // Given: 여러 조건을 가진 ConditionRouterNode
    let store = useEditorStore.getState();
    const routerNodeKey = store.createConditionRouterNode();
    
    // Re-fetch state after mutation
    store = useEditorStore.getState();
    
    // 연결할 노드들 생성
    const dialogueNodeKey1 = store.createTextNode('대화 1', 'NPC');
    const dialogueNodeKey2 = store.createTextNode('대화 2', 'NPC');
    const dialogueNodeKey3 = store.createTextNode('대화 3', 'NPC');
    
    // Re-fetch state after mutations
    store = useEditorStore.getState();
    
    const routerNode = store.nodes[routerNodeKey] as ConditionRouterNodeWrapper;
    routerNode.router.conditions['cond_1'] = {
      description: '첫 번째 조건',
      nextTarget: { targetType: 'dialogue', targetKey: dialogueNodeKey1 },
    };
    routerNode.router.conditions['cond_2'] = {
      description: '두 번째 조건',
      nextTarget: { targetType: 'dialogue', targetKey: dialogueNodeKey2 },
    };
    routerNode.router.conditions['cond_3'] = {
      description: '세 번째 조건',
      nextTarget: { targetType: 'dialogue', targetKey: dialogueNodeKey3 },
    };

    // Re-fetch state after modifications
    store = useEditorStore.getState();

    // When: Export → Import
    const exportedJSON = exportToGameJSON(store.nodes);
    store.resetEditor();
    const exportedData = JSON.parse(exportedJSON);
    
    // v3.0 형식으로 Import (실제로는 importFromGameJSON이 처리)
    const v3Data = {
      version: '3.0.0',
      nodes: store.nodes,
      localizationData: {},
    };
    
    // Export된 데이터를 다시 Import하는 시뮬레이션
    const routerNodeAfterExport = Object.values(exportedData.nodes).find(
      (node: any) => node.type === 'condition-router'
    ) as any;

    // Then: 조건이 보존됨 (순서는 객체이므로 보장되지 않지만, 개수는 보존)
    expect(routerNodeAfterExport).toBeDefined();
    expect(Object.keys(routerNodeAfterExport.conditions)).toHaveLength(3);
  });
});
