import { test, expect } from '@playwright/test';

/**
 * Test ID: REFACTOR-V3-E2E-001
 * Requirement: 노드 선택 → PropertyPanel 표시
 * Test Level: E2E
 * Priority: P0
 * Risk Link: R-001, R-003
 * Notes: 텍스트/선택지 노드 각각 테스트
 *
 * Purpose: v3.0 리팩토링 후 PropertyPanel이 nodes 구조에서 올바르게 데이터를 가져오는지 검증
 * Critical Bug: PropertyPanel.tsx가 구버전 templateData 구조를 참조하여 selectedNode가 undefined 되는 버그 회귀 방지
 */
test.describe('REFACTOR-V3-E2E-001: 노드 선택 → PropertyPanel 표시 @p0', () => {
  test.beforeEach(async ({ page }) => {
    // Given: 앱 시작
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('텍스트 노드 선택 시 PropertyPanel에 올바른 데이터 표시', async ({ page }) => {
    // Given: 텍스트 노드 생성
    const addNodeButton = page.locator('button:has-text("텍스트 노드 추가")').first();
    await addNodeButton.click();

    // 노드가 캔버스에 생성될 때까지 대기
    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });

    // When: 노드 클릭하여 선택
    await nodeElement.click();

    // Then: PropertyPanel이 표시되고 올바른 데이터가 로드됨
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    await expect(propertyPanel).toBeVisible({ timeout: 3000 });

    // PropertyPanel에 텍스트 입력 필드가 표시되는지 확인
    const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    const contentTextarea = propertyPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();

    await expect(speakerInput).toBeVisible();
    await expect(contentTextarea).toBeVisible();

    // PropertyPanel이 비어있지 않은지 확인 (R-001 버그 검증)
    const panelText = await propertyPanel.textContent();
    expect(panelText).not.toBe('');
    expect(panelText?.length).toBeGreaterThan(10);
  });

  test('선택지 노드 선택 시 PropertyPanel에 선택지 옵션 표시', async ({ page }) => {
    // Given: 선택지 노드 생성
    const addChoiceButton = page.locator('button:has-text("선택지 노드 추가")').first();
    await addChoiceButton.click();

    // 노드가 캔버스에 생성될 때까지 대기
    const choiceNode = page.locator('[data-testid^="node-"][data-node-type="choice"]').first();
    await expect(choiceNode).toBeVisible({ timeout: 5000 });

    // When: 선택지 노드 클릭
    await choiceNode.click();

    // Then: PropertyPanel에 선택지 관련 UI 표시
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    await expect(propertyPanel).toBeVisible({ timeout: 3000 });

    // 선택지 추가 버튼 또는 선택지 목록이 표시되는지 확인
    const hasChoiceUI =
      (await propertyPanel.locator('button:has-text("선택지 추가")').count()) > 0 ||
      (await propertyPanel.locator('[data-testid^="choice-"]').count()) > 0;

    expect(hasChoiceUI).toBeTruthy();
  });

  test('다른 노드로 선택 변경 시 PropertyPanel 업데이트', async ({ page }) => {
    // Given: 두 개의 텍스트 노드 생성
    const addNodeButton = page.locator('button:has-text("텍스트 노드 추가")').first();
    await addNodeButton.click();
    await page.waitForTimeout(500);
    await addNodeButton.click();

    const nodes = page.locator('[data-testid^="node-"]');
    await expect(nodes).toHaveCount(2, { timeout: 5000 });

    const firstNode = nodes.nth(0);
    const secondNode = nodes.nth(1);

    // When: 첫 번째 노드 선택 후 텍스트 입력
    await firstNode.click();
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    await speakerInput.fill('첫 번째 화자');

    // When: 두 번째 노드 선택
    await secondNode.click();
    await page.waitForTimeout(300);

    // Then: PropertyPanel이 두 번째 노드의 데이터로 업데이트됨
    const updatedSpeaker = await speakerInput.inputValue();
    expect(updatedSpeaker).not.toBe('첫 번째 화자'); // 두 번째 노드는 비어있거나 다른 값
  });

  test('노드 선택 해제 시 PropertyPanel 상태 변경', async ({ page }) => {
    // Given: 노드 하나 생성 및 선택
    const addNodeButton = page.locator('button:has-text("텍스트 노드 추가")').first();
    await addNodeButton.click();

    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });
    await nodeElement.click();

    const propertyPanel = page.locator('[data-testid="property-panel"]');
    await expect(propertyPanel).toBeVisible();

    // When: 캔버스 빈 공간 클릭하여 선택 해제
    await page.locator('[data-testid="canvas"]').click({ position: { x: 50, y: 50 } });
    await page.waitForTimeout(300);

    // Then: PropertyPanel이 빈 상태로 변경되거나 숨겨짐
    const panelAfterDeselect = await propertyPanel.isVisible();
    if (panelAfterDeselect) {
      // 패널이 여전히 보이지만 내용이 비워졌는지 확인
      const inputCount = await propertyPanel.locator('input:visible, textarea:visible').count();
      expect(inputCount).toBe(0);
    }
  });
});
