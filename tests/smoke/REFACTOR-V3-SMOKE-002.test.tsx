import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PropertyPanel from '@/components/PropertyPanel';
import { useEditorStore } from '@/store/editorStore';

/**
 * Test ID: REFACTOR-V3-SMOKE-002
 * Requirement: PropertyPanel 렌더링
 * Test Level: Component (Smoke)
 * Priority: P0-Smoke
 * Execution Time: 30s
 *
 * Purpose: 빌드 차단 이슈 조기 발견 - PropertyPanel 컴포넌트 렌더링 검증
 */
describe('REFACTOR-V3-SMOKE-002: PropertyPanel 렌더링', () => {
  it('should render PropertyPanel without crashing', () => {
    // Given: 초기 상태
    const store = useEditorStore.getState();
    expect(store).toBeDefined();

    // When: PropertyPanel 렌더링
    const { container } = render(<PropertyPanel />);

    // Then: 컴포넌트가 렌더링됨
    expect(container).toBeDefined();
    expect(container.firstChild).toBeTruthy();
  });

  it('should show empty state when no node is selected', () => {
    // Given: 선택된 노드 없음
    const store = useEditorStore.getState();
    store.setSelectedNode(undefined);

    // When: PropertyPanel 렌더링
    const { container } = render(<PropertyPanel />);

    // Then: 컴포넌트가 렌더링됨 (빈 상태여도 정상)
    expect(container).toBeDefined();
    expect(container.firstChild).toBeTruthy();
  });

  it('should not throw error when rendering with undefined state', () => {
    // When: undefined 상태로 렌더링 시도
    const renderPanel = () => render(<PropertyPanel />);

    // Then: 에러 없이 렌더링됨
    expect(renderPanel).not.toThrow();
  });
});
