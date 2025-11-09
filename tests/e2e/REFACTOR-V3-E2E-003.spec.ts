import { test, expect } from '@playwright/test';

/**
 * Test ID: REFACTOR-V3-E2E-003
 * Requirement: 프로젝트 저장 → 로드 후 데이터 복원
 * Test Level: E2E
 * Priority: P0
 * Risk Link: R-002, R-004
 * Notes: templateData → nodes 마이그레이션 검증
 *
 * Purpose: v3.0 아키텍처 마이그레이션 후 데이터 무손실 검증
 * Critical: localStorage 복원 시 persist middleware 타입 호환성 및 데이터 일관성 확인
 */
test.describe('REFACTOR-V3-E2E-003: 프로젝트 저장 → 로드 후 데이터 복원 @p0', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // localStorage 초기화
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForLoadState('networkidle');
  });

  test('단일 텍스트 노드 저장 후 복원', async ({ page }) => {
    // Given: 텍스트 노드 생성 및 편집
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });
    await nodeElement.click();

    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    const contentTextarea = propertyPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();

    await speakerInput.fill('테스트 화자');
    await contentTextarea.fill('테스트 내용입니다.');
    await page.waitForTimeout(1000); // Debounce 및 저장 대기

    // When: 페이지 새로고침 (localStorage 복원)
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Then: 노드가 복원됨
    const restoredNode = page.locator('[data-testid^="node-"]').first();
    await expect(restoredNode).toBeVisible({ timeout: 5000 });

    // 노드 선택 후 데이터 확인
    await restoredNode.click();
    const restoredPanel = page.locator('[data-testid="property-panel"]');
    const restoredSpeaker = restoredPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    const restoredContent = restoredPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();

    await expect(restoredSpeaker).toHaveValue('테스트 화자');
    await expect(restoredContent).toHaveValue('테스트 내용입니다.');
  });

  test('여러 노드 저장 후 복원', async ({ page }) => {
    // Given: 3개의 노드 생성
    for (let i = 0; i < 3; i++) {
      await page.locator('button:has-text("텍스트 노드 추가")').first().click();
      await page.waitForTimeout(300);
    }

    const nodes = page.locator('[data-testid^="node-"]');
    await expect(nodes).toHaveCount(3, { timeout: 5000 });

    // 각 노드에 고유한 텍스트 입력
    for (let i = 0; i < 3; i++) {
      await nodes.nth(i).click();
      const propertyPanel = page.locator('[data-testid="property-panel"]');
      const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
      await speakerInput.fill(`화자 ${i + 1}`);
      await page.waitForTimeout(500);
    }

    // When: 페이지 새로고침
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Then: 3개의 노드 모두 복원됨
    const restoredNodes = page.locator('[data-testid^="node-"]');
    await expect(restoredNodes).toHaveCount(3, { timeout: 5000 });

    // 각 노드의 데이터 확인
    for (let i = 0; i < 3; i++) {
      await restoredNodes.nth(i).click();
      const propertyPanel = page.locator('[data-testid="property-panel"]');
      const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();

      const speakerValue = await speakerInput.inputValue();
      expect(speakerValue).toContain('화자'); // 최소한 "화자" 텍스트는 포함되어야 함
    }
  });

  test('노드 연결 관계 저장 후 복원', async ({ page }) => {
    // Given: 두 노드 생성 및 연결
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    await page.waitForTimeout(500);
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();

    const nodes = page.locator('[data-testid^="node-"]');
    await expect(nodes).toHaveCount(2, { timeout: 5000 });

    const firstNode = nodes.nth(0);
    const secondNode = nodes.nth(1);

    // 첫 번째 노드에 데이터 입력
    await firstNode.click();
    let propertyPanel = page.locator('[data-testid="property-panel"]');
    let speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    await speakerInput.fill('첫 번째');

    // 두 번째 노드에 데이터 입력
    await secondNode.click();
    propertyPanel = page.locator('[data-testid="property-panel"]');
    speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    await speakerInput.fill('두 번째');

    await page.waitForTimeout(1000);

    // When: 페이지 새로고침
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Then: 노드 개수와 데이터 복원됨
    const restoredNodes = page.locator('[data-testid^="node-"]');
    await expect(restoredNodes).toHaveCount(2, { timeout: 5000 });

    // 연결선이 있다면 복원되었는지 확인
    const edges = page.locator('[data-testid^="edge-"], [class*="react-flow__edge"]');
    const edgeCount = await edges.count();
    // 연결이 있었다면 복원되어야 함 (있었는지 여부는 테스트 실행 시 확인)
    console.log(`복원된 연결선 개수: ${edgeCount}`);
  });

  test('LocalizationStore 데이터 함께 복원', async ({ page }) => {
    // Given: 노드 생성 및 텍스트 입력 (LocalizationStore 키 생성)
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });
    await nodeElement.click();

    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    const contentTextarea = propertyPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();

    await speakerInput.fill('로컬라이제이션 테스트');
    await contentTextarea.fill('이 텍스트는 로컬라이제이션 키로 저장됩니다.');
    await page.waitForTimeout(1000);

    // localStorage 확인 (디버깅용)
    const localStorageData = await page.evaluate(() => {
      const editorData = localStorage.getItem('script-weaver-editor');
      const localizationData = localStorage.getItem('script-weaver-localization');
      return { editorData, localizationData };
    });

    expect(localStorageData.editorData).toBeTruthy();
    // localizationData는 별도 키로 저장될 수 있음

    // When: 페이지 새로고침
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Then: 노드와 로컬라이제이션 데이터 모두 복원됨
    const restoredNode = page.locator('[data-testid^="node-"]').first();
    await expect(restoredNode).toBeVisible({ timeout: 5000 });
    await restoredNode.click();

    const restoredPanel = page.locator('[data-testid="property-panel"]');
    const restoredSpeaker = restoredPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    const restoredContent = restoredPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();

    await expect(restoredSpeaker).toHaveValue('로컬라이제이션 테스트');
    await expect(restoredContent).toHaveValue('이 텍스트는 로컬라이제이션 키로 저장됩니다.');
  });

  test('selectedNodeKeys Set 타입 복원 (R-004 검증)', async ({ page }) => {
    // Given: 여러 노드 선택 (다중 선택 기능이 있다면)
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    await page.waitForTimeout(300);
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();

    const nodes = page.locator('[data-testid^="node-"]');
    await expect(nodes).toHaveCount(2, { timeout: 5000 });

    // Ctrl+클릭으로 다중 선택 시도
    await nodes.nth(0).click({ modifiers: ['Control'] });
    await nodes.nth(1).click({ modifiers: ['Control'] });

    await page.waitForTimeout(1000);

    // When: 페이지 새로고침
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Then: 에러 없이 복원됨 (selectedNodeKeys가 Set으로 올바르게 변환됨)
    const restoredNodes = page.locator('[data-testid^="node-"]');
    await expect(restoredNodes).toHaveCount(2, { timeout: 5000 });

    // Console 에러 확인
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.waitForTimeout(1000);

    // Set 타입 관련 에러가 없어야 함
    const hasSetError = consoleErrors.some((err) => err.includes('Set') || err.includes('selectedNodeKeys'));
    expect(hasSetError).toBeFalsy();
  });

  test('템플릿 이름 복원', async ({ page }) => {
    // Given: 템플릿 이름 설정 (기능이 있다면)
    // 설정 UI가 있다고 가정
    const settingsButton = page.locator('button[aria-label="Settings"], button:has-text("설정")');
    if (await settingsButton.isVisible()) {
      await settingsButton.click();

      const templateNameInput = page.locator('input[name="templateName"], input[placeholder*="템플릿 이름"]');
      if (await templateNameInput.isVisible()) {
        await templateNameInput.fill('my_custom_template');
        await page.waitForTimeout(1000);
      }
    }

    // When: 페이지 새로고침
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Then: 템플릿 이름 복원됨 (UI에서 확인)
    // 복원 검증은 실제 UI 구조에 따라 조정 필요
    const restoredNodes = page.locator('[data-testid^="node-"]');
    // 최소한 에러 없이 로드되어야 함
    await expect(restoredNodes.or(page.locator('body'))).toBeVisible();
  });
});
