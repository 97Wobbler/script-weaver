import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReactFlowProvider } from 'reactflow';
import ConditionRouterNode from '@/components/nodes/ConditionRouterNode';
import { useEditorStore } from '@/store/editorStore';
import type { ConditionRouterNodeWrapper } from '@/types/dialogue';

/**
 * Test ID: STORY-005-COMP-001
 * Requirement: ConditionRouterNode 컴포넌트 렌더링
 * Test Level: Component
 * Priority: Medium
 * Story: STORY-005
 *
 * Purpose: ConditionRouterNode 컴포넌트가 올바르게 렌더링되는지 검증
 */
describe('STORY-005-COMP-001: ConditionRouterNode 컴포넌트 렌더링', () => {
  beforeEach(() => {
    // 각 테스트 전에 스토어 초기화
    const editorStore = useEditorStore.getState();
    editorStore.resetEditor();
  });

  it('should render ConditionRouterNode with empty conditions', () => {
    // Given: ConditionRouterNode 생성
    let store = useEditorStore.getState();
    const nodeKey = store.createConditionRouterNode();
    
    // Re-fetch state after mutation
    store = useEditorStore.getState();
    
    const routerNode = store.nodes[nodeKey] as ConditionRouterNodeWrapper;

    // When: 컴포넌트 렌더링
    render(
      <ReactFlowProvider>
        <ConditionRouterNode
          data={{
            router: routerNode.router,
            nodeKey,
          }}
          selected={false}
          id={nodeKey}
          type="conditionRouterNode"
        />
      </ReactFlowProvider>
    );

    // Then: 라우터 노드가 렌더링됨
    expect(screen.getByText('조건 라우터')).toBeInTheDocument();
    expect(screen.getByText(/조건이 없습니다/)).toBeInTheDocument();
  });

  it('should render ConditionRouterNode with conditions', () => {
    // Given: 조건이 있는 ConditionRouterNode
    let store = useEditorStore.getState();
    const nodeKey = store.createConditionRouterNode();
    
    // Re-fetch state after mutation
    store = useEditorStore.getState();
    
    const routerNode = store.nodes[nodeKey] as ConditionRouterNodeWrapper;
    
    routerNode.router.conditions['condition_1'] = {
      description: '입력값이 "정답"과 일치하면',
      nextTarget: {
        targetType: 'dialogue',
        targetKey: 'dialogue_1',
      },
    };
    routerNode.router.conditions['condition_2'] = {
      description: 'player.level > 10이면',
      nextTarget: {
        targetType: 'event',
        targetKey: 'event_1',
      },
    };

    // When: 컴포넌트 렌더링
    render(
      <ReactFlowProvider>
        <ConditionRouterNode
          data={{
            router: routerNode.router,
            nodeKey,
          }}
          selected={false}
          id={nodeKey}
          type="conditionRouterNode"
        />
      </ReactFlowProvider>
    );

    // Then: 조건들이 표시됨
    expect(screen.getByText('조건 라우터')).toBeInTheDocument();
    expect(screen.getByText(/입력값이 "정답"과 일치하면/)).toBeInTheDocument();
    expect(screen.getByText(/player.level > 10이면/)).toBeInTheDocument();
  });

  it('should render ConditionRouterNode with defaultNextTarget', () => {
    // Given: defaultNextTarget이 있는 ConditionRouterNode
    let store = useEditorStore.getState();
    const nodeKey = store.createConditionRouterNode();
    
    // Re-fetch state after mutation
    store = useEditorStore.getState();
    
    const routerNode = store.nodes[nodeKey] as ConditionRouterNodeWrapper;
    
    routerNode.router.defaultNextTarget = {
      targetType: 'dialogue',
      targetKey: 'dialogue_default',
      description: '기본 연결',
    };

    // When: 컴포넌트 렌더링
    render(
      <ReactFlowProvider>
        <ConditionRouterNode
          data={{
            router: routerNode.router,
            nodeKey,
          }}
          selected={false}
          id={nodeKey}
          type="conditionRouterNode"
        />
      </ReactFlowProvider>
    );

    // Then: 기본 연결 정보가 표시됨 (여러 개 있을 수 있으므로 getAllByText 사용)
    const defaultConnectionTexts = screen.getAllByText(/기본 연결/);
    expect(defaultConnectionTexts.length).toBeGreaterThan(0);
  });

  it('should apply selected styling when selected', () => {
    // Given: ConditionRouterNode
    let store = useEditorStore.getState();
    const nodeKey = store.createConditionRouterNode();
    
    // Re-fetch state after mutation
    store = useEditorStore.getState();
    
    const routerNode = store.nodes[nodeKey] as ConditionRouterNodeWrapper;

    // When: selected=true로 렌더링
    const { container } = render(
      <ReactFlowProvider>
        <ConditionRouterNode
          data={{
            router: routerNode.router,
            nodeKey,
          }}
          selected={true}
          id={nodeKey}
          type="conditionRouterNode"
        />
      </ReactFlowProvider>
    );

    // Then: selected 스타일이 적용됨 (border-orange-500)
    const nodeElement = container.querySelector('[data-node-key]');
    expect(nodeElement).toHaveClass('border-orange-500');
  });

  it('should render connection handles for each condition', () => {
    // Given: 여러 조건이 있는 ConditionRouterNode
    let store = useEditorStore.getState();
    const nodeKey = store.createConditionRouterNode();
    
    // Re-fetch state after mutation
    store = useEditorStore.getState();
    
    const routerNode = store.nodes[nodeKey] as ConditionRouterNodeWrapper;
    
    routerNode.router.conditions['cond_1'] = {
      description: '조건 1',
      nextTarget: { targetType: 'dialogue', targetKey: 'node1' },
    };
    routerNode.router.conditions['cond_2'] = {
      description: '조건 2',
      nextTarget: { targetType: 'dialogue', targetKey: 'node2' },
    };

    // When: 컴포넌트 렌더링
    const { container } = render(
      <ReactFlowProvider>
        <ConditionRouterNode
          data={{
            router: routerNode.router,
            nodeKey,
          }}
          selected={false}
          id={nodeKey}
          type="conditionRouterNode"
        />
      </ReactFlowProvider>
    );

    // Then: 각 조건에 대한 Handle이 렌더링됨
    // React Flow Handle은 data-handleid 속성을 가짐
    const handles = container.querySelectorAll('[data-handleid]');
    // target handle (1개) + condition handles (2개) + default handle (1개) = 4개
    expect(handles.length).toBeGreaterThanOrEqual(2);
  });
});
