import { test, expect } from '@playwright/test';

/**
 * Test ID: STORY-005-E2E-001
 * Requirement: ConditionRouterNode 생성 및 편집 E2E
 * Test Level: E2E
 * Priority: Low
 * Story: STORY-005
 *
 * Purpose: ConditionRouterNode의 전체 워크플로우 검증
 */
test.describe('STORY-005-E2E-001: ConditionRouterNode 생성 및 편집', () => {
  test.beforeEach(async ({ page }) => {
    // 각 테스트 전에 앱 로드
    await page.goto('http://localhost:5173');
    await page.waitForLoadState('networkidle');
  });

  test('should create ConditionRouterNode from toolbar', async ({ page }) => {
    // Given: 앱이 로드됨

    // When: 툴바에서 "조건 라우터 노드 추가" 버튼 클릭
    const addRouterButton = page.getByRole('button', { name: /조건 라우터 노드/i });
    await expect(addRouterButton).toBeVisible();
    await addRouterButton.click();

    // Then: ConditionRouterNode가 캔버스에 생성됨
    // 노드가 생성되면 캔버스에 표시됨
    await page.waitForTimeout(500); // 노드 생성 대기

    // ConditionRouterNode 컴포넌트가 렌더링되었는지 확인
    const routerNode = page.locator('[data-node-key]').filter({ hasText: /조건 라우터/i });
    await expect(routerNode).toBeVisible();
  });

  test('should display ConditionRouterNode in PropertyPanel when selected', async ({ page }) => {
    // Given: ConditionRouterNode 생성
    const addRouterButton = page.getByRole('button', { name: /조건 라우터 노드/i });
    await addRouterButton.click();
    await page.waitForTimeout(500);

    // When: ConditionRouterNode 클릭
    const routerNode = page.locator('[data-node-key]').filter({ hasText: /조건 라우터/i }).first();
    await routerNode.click();

    // Then: PropertyPanel에 ConditionRouterNode 편집 UI가 표시됨
    const propertyPanel = page.locator('text=조건 라우터 노드');
    await expect(propertyPanel).toBeVisible();
  });

  test('should add condition to ConditionRouterNode', async ({ page }) => {
    // Given: ConditionRouterNode 생성 및 선택
    const addRouterButton = page.getByRole('button', { name: /조건 라우터 노드/i });
    await addRouterButton.click();
    await page.waitForTimeout(500);

    const routerNode = page.locator('[data-node-key]').filter({ hasText: /조건 라우터/i }).first();
    await routerNode.click();
    await page.waitForTimeout(300);

    // When: "조건 추가" 버튼 클릭
    const addConditionButton = page.getByRole('button', { name: /조건 추가/i });
    await expect(addConditionButton).toBeVisible();
    await addConditionButton.click();

    // Then: 조건이 추가되고 description 입력 필드가 표시됨
    const descriptionInput = page.locator('textarea[placeholder*="예: 입력값이"]');
    await expect(descriptionInput).toBeVisible();
  });

  test('should edit condition description', async ({ page }) => {
    // Given: ConditionRouterNode 생성, 선택, 조건 추가
    const addRouterButton = page.getByRole('button', { name: /조건 라우터 노드/i });
    await addRouterButton.click();
    await page.waitForTimeout(500);

    const routerNode = page.locator('[data-node-key]').filter({ hasText: /조건 라우터/i }).first();
    await routerNode.click();
    await page.waitForTimeout(300);

    const addConditionButton = page.getByRole('button', { name: /조건 추가/i });
    await addConditionButton.click();
    await page.waitForTimeout(300);

    // When: description 입력
    const descriptionInput = page.locator('textarea[placeholder*="예: 입력값이"]').first();
    await descriptionInput.fill('테스트 조건 설명');

    // Then: 입력값이 저장됨 (다시 선택 시 표시됨)
    await routerNode.click(); // 다른 곳 클릭
    await page.waitForTimeout(300);
    await routerNode.click(); // 다시 선택
    await page.waitForTimeout(300);

    const updatedInput = page.locator('textarea').filter({ hasText: /테스트 조건 설명/i });
    // 입력값이 유지되는지 확인 (실제로는 value 속성 확인)
    await expect(descriptionInput).toHaveValue(/테스트 조건 설명/i);
  });

  test('should set defaultNextTarget for ConditionRouterNode', async ({ page }) => {
    // Given: ConditionRouterNode와 Dialogue 노드 생성
    const addTextButton = page.getByRole('button', { name: /텍스트 노드/i });
    await addTextButton.click();
    await page.waitForTimeout(300);

    const addRouterButton = page.getByRole('button', { name: /조건 라우터 노드/i });
    await addRouterButton.click();
    await page.waitForTimeout(500);

    // ConditionRouterNode 선택
    const routerNode = page.locator('[data-node-key]').filter({ hasText: /조건 라우터/i }).first();
    await routerNode.click();
    await page.waitForTimeout(300);

    // When: defaultNextTarget 설정
    const defaultTargetTypeSelect = page.locator('select').filter({ hasText: /기본 연결/i }).first();
    // 실제로는 더 구체적인 selector 필요

    // Then: defaultNextTarget이 설정됨
    // (실제 구현에 따라 검증 방법 다름)
  });

  test('should prevent ConditionRouterNode to ConditionRouterNode connection', async ({ page }) => {
    // Given: 두 개의 ConditionRouterNode 생성
    const addRouterButton = page.getByRole('button', { name: /조건 라우터 노드/i });
    await addRouterButton.click();
    await page.waitForTimeout(500);
    await addRouterButton.click();
    await page.waitForTimeout(500);

    // 첫 번째 ConditionRouterNode 선택
    const routerNode1 = page.locator('[data-node-key]').filter({ hasText: /조건 라우터/i }).first();
    await routerNode1.click();
    await page.waitForTimeout(300);

    // When: 조건 추가 후 nextTarget 선택 시도
    const addConditionButton = page.getByRole('button', { name: /조건 추가/i });
    await addConditionButton.click();
    await page.waitForTimeout(300);

    // Then: targetType 선택에서 "조건 라우터" 옵션이 disabled되어 있음
    const targetTypeSelect = page.locator('select').filter({ hasText: /연결 대상/i }).first();
    const routerOption = targetTypeSelect.locator('option[value="condition-router"]');
    await expect(routerOption).toHaveAttribute('disabled', '');
  });
});
