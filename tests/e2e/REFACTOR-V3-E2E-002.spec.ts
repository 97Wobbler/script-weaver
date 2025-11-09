import { test, expect } from '@playwright/test';

/**
 * Test ID: REFACTOR-V3-E2E-002
 * Requirement: PropertyPanel에서 텍스트 편집
 * Test Level: E2E
 * Priority: P0
 * Risk Link: R-001, R-003
 * Notes: speaker, content 수정 테스트
 *
 * Purpose: PropertyPanel에서 텍스트 편집 시 실시간 업데이트 및 저장 검증
 * Critical: 사용자 워크플로의 핵심 경로 (노드 선택 → 편집 → 저장)
 */
test.describe('REFACTOR-V3-E2E-002: PropertyPanel에서 텍스트 편집 @p0', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('화자(speaker) 텍스트 편집 및 실시간 업데이트', async ({ page }) => {
    // Given: 텍스트 노드 생성 및 선택
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });
    await nodeElement.click();

    // When: PropertyPanel에서 화자 입력
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    await speakerInput.fill('NPC 상인');

    // Then: 입력한 값이 즉시 반영됨
    await expect(speakerInput).toHaveValue('NPC 상인');

    // 노드에도 텍스트가 반영되는지 확인 (실시간 업데이트)
    await page.waitForTimeout(500); // Debounce 대기
    const nodeText = await nodeElement.textContent();
    expect(nodeText).toContain('NPC 상인');
  });

  test('내용(content) 텍스트 편집 및 실시간 업데이트', async ({ page }) => {
    // Given: 텍스트 노드 생성 및 선택
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });
    await nodeElement.click();

    // When: PropertyPanel에서 내용 입력
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const contentTextarea = propertyPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();
    await contentTextarea.fill('안녕하세요! 무엇을 도와드릴까요?');

    // Then: 입력한 값이 즉시 반영됨
    await expect(contentTextarea).toHaveValue('안녕하세요! 무엇을 도와드릴까요?');

    // 노드에도 내용이 반영되는지 확인
    await page.waitForTimeout(500);
    const nodeText = await nodeElement.textContent();
    expect(nodeText).toContain('안녕하세요!');
  });

  test('화자와 내용 동시 편집 후 저장', async ({ page }) => {
    // Given: 텍스트 노드 생성 및 선택
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });
    await nodeElement.click();

    // When: 화자와 내용 모두 편집
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    const contentTextarea = propertyPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();

    await speakerInput.fill('엘프 여왕');
    await contentTextarea.fill('우리 숲에 온 것을 환영합니다, 여행자여.');

    await page.waitForTimeout(500);

    // Then: 두 값 모두 저장됨
    await expect(speakerInput).toHaveValue('엘프 여왕');
    await expect(contentTextarea).toHaveValue('우리 숲에 온 것을 환영합니다, 여행자여.');

    // 노드에도 반영되었는지 확인
    const nodeText = await nodeElement.textContent();
    expect(nodeText).toContain('엘프 여왕');
    expect(nodeText).toContain('우리 숲에');
  });

  test('선택지 노드의 선택지 텍스트 편집', async ({ page }) => {
    // Given: 선택지 노드 생성 및 선택
    await page.locator('button:has-text("선택지 노드 추가")').first().click();
    const choiceNode = page.locator('[data-testid^="node-"]').first();
    await expect(choiceNode).toBeVisible({ timeout: 5000 });
    await choiceNode.click();

    // When: 첫 번째 선택지 텍스트 편집
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const firstChoiceInput = propertyPanel.locator('[data-testid^="choice-"][data-testid$="-text-input"]').first();

    if (await firstChoiceInput.isVisible()) {
      await firstChoiceInput.fill('옵션 1: 대화하기');

      // Then: 선택지 텍스트가 업데이트됨
      await expect(firstChoiceInput).toHaveValue('옵션 1: 대화하기');
    } else {
      // 선택지 추가 버튼 클릭 후 입력
      const addChoiceButton = propertyPanel.locator('button:has-text("선택지 추가")').first();
      await addChoiceButton.click();

      const newChoiceInput = propertyPanel.locator('[data-testid^="choice-"][data-testid$="-text-input"]').first();
      await newChoiceInput.fill('옵션 1: 대화하기');

      await expect(newChoiceInput).toHaveValue('옵션 1: 대화하기');
    }
  });

  test('긴 텍스트 입력 시 처리', async ({ page }) => {
    // Given: 텍스트 노드 생성 및 선택
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });
    await nodeElement.click();

    // When: 매우 긴 텍스트 입력
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const contentTextarea = propertyPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();

    const longText =
      '이것은 매우 긴 텍스트입니다. '.repeat(50) + '게임 대사는 때때로 길어질 수 있으며, 시스템은 이를 적절히 처리해야 합니다.';

    await contentTextarea.fill(longText);

    // Then: 긴 텍스트가 문제없이 저장됨
    const savedValue = await contentTextarea.inputValue();
    expect(savedValue.length).toBeGreaterThan(500);
    expect(savedValue).toContain('게임 대사는');
  });

  test('특수 문자 입력 처리', async ({ page }) => {
    // Given: 텍스트 노드 생성 및 선택
    await page.locator('button:has-text("텍스트 노드 추가")').first().click();
    const nodeElement = page.locator('[data-testid^="node-"]').first();
    await expect(nodeElement).toBeVisible({ timeout: 5000 });
    await nodeElement.click();

    // When: 특수 문자 포함 텍스트 입력
    const propertyPanel = page.locator('[data-testid="property-panel"]');
    const speakerInput = propertyPanel.locator('input[placeholder*="화자"], input[placeholder*="Speaker"]').first();
    const contentTextarea = propertyPanel.locator('textarea[placeholder*="내용"], textarea[placeholder*="Content"]').first();

    await speakerInput.fill('??? (미지의 존재)');
    await contentTextarea.fill('"안녕?" <웃음> & [시스템 메시지]');

    // Then: 특수 문자가 올바르게 저장됨
    await expect(speakerInput).toHaveValue('??? (미지의 존재)');
    await expect(contentTextarea).toHaveValue('"안녕?" <웃음> & [시스템 메시지]');
  });
});
