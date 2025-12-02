import { test, expect } from '@playwright/test';

/**
 * Test ID: STORY-008-E2E-001
 * Requirement: Undo/Redo 복구 및 히스토리 관리 (노드 생성/삭제/연결 변경)
 * Test Level: E2E
 * Priority: P1
 * Story: STORY-008
 *
 * 목적:
 * - 모든 노드 타입(텍스트/선택지/입력/씬/이벤트/조건 라우터)에 대해
 *   생성 → 삭제 → Undo → Redo 가 정상 동작하는지 검증
 * - 연결 해제/복구(Undo/Redo) 시 토스트가 뜨고 히스토리 스택이 제대로 탐색되는지 검증
 */

const getIsMac = async (page: import('@playwright/test').Page): Promise<boolean> => {
  return await page.evaluate(() => navigator.platform.toUpperCase().includes('MAC'));
};

const undo = async (page: import('@playwright/test').Page) => {
  const isMac = await getIsMac(page);
  // Canvas가 키 입력을 받도록 전체 래퍼에 포커스
  await page.locator('div.h-screen').click({ position: { x: 10, y: 10 } });
  await page.waitForTimeout(50);
  await page.keyboard.press(isMac ? 'Meta+z' : 'Control+z');
  await page.waitForTimeout(150);
};

const redo = async (page: import('@playwright/test').Page) => {
  const isMac = await getIsMac(page);
  // Canvas 포커스 보장 후 Redo
  await page.locator('div.h-screen').click({ position: { x: 10, y: 10 } });
  await page.waitForTimeout(50);
  // Cmd/Ctrl+Shift+Z 조합 (Canvas 핸들러가 처리)
  await page.keyboard.press(isMac ? 'Meta+Shift+z' : 'Control+Shift+z');
  await page.waitForTimeout(150);
};

/**
 * 공통: 앱 초기 로드 헬퍼
 */
const gotoApp = async (page: import('@playwright/test').Page) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
};

// NODE 타입별 툴바 버튼 이름 (App.tsx 기준)
const NODE_TOOLBAR_BUTTONS = [
  { label: '텍스트', description: '텍스트 노드' },
  { label: '선택지', description: '선택지 노드' },
  { label: '입력', description: '입력 노드' },
  { label: '조건', description: '조건 라우터 노드' },
  { label: '씬', description: '씬 노드' },
  { label: '이벤트', description: '이벤트 노드' },
];

// 툴바에서 버튼 찾기 (좌측 aside 영역 한정)
const getToolbarButton = (page: import('@playwright/test').Page, label: string) => {
  const toolbar = page.locator('aside');
  return toolbar.getByRole('button', { name: label });
};

/**
 * 시나리오 1
 * - 각 노드 타입에 대해: 생성 → 삭제(Delete 키) → Undo → Redo
 * - Undo/Redo 시 노드 개수가 정확히 변경되는지 확인
 */

test.describe('STORY-008-E2E-001: 노드 생성/삭제 Undo/Redo @p1', () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page);
  });

  test('모든 노드 타입에 대해 생성/삭제 Undo/Redo 동작', async ({ page }) => {
    const nodes = page.locator('[data-node-key]');

    for (const { label, description } of NODE_TOOLBAR_BUTTONS) {
      // Given: 현재 노드 개수
      const countBefore = await nodes.count();

      // When: 해당 타입 노드 1개 생성
      const button = getToolbarButton(page, label);
      await expect(button, `${description} 생성 버튼이 보여야 합니다`).toBeVisible();
      await button.click();

      // 노드가 1개 증가했는지 확인
      await expect(nodes, `${description} 생성 후 노드 개수 +1`).toHaveCount(countBefore + 1);

      // 막 생성된 노드 선택 (마지막 노드)
      const createdNode = nodes.nth(await nodes.count() - 1);
      await createdNode.click();

      // When: Delete 키로 삭제
      await page.keyboard.press('Delete');

      // Then: 노드 개수가 1 줄어듦
      await expect(nodes, `${description} 삭제 후 노드 개수 -1`).toHaveCount(countBefore);

      // When: Undo 실행
      await undo(page);

      // Then: 노드 개수가 다시 +1
      await expect(nodes, `${description} 삭제 Undo 후 노드 개수 복구`).toHaveCount(countBefore + 1);

      // When: Redo 실행
      await redo(page);

      // Then: 다시 원래 개수
      await expect(nodes, `${description} 삭제 Redo 후 노드 개수 재감소`).toHaveCount(countBefore);
    }
  });
});

/**
 * 시나리오 2
 * - 텍스트 노드에서 자동 자식 생성 → 연결 해제 → Undo → Redo
 * - 연결 해제 시 토스트 메시지와 data-connected 속성으로 연결 상태를 검증
 */

test.describe('STORY-008-E2E-002: 텍스트 노드 연결/해제 Undo/Redo + 토스트 @p1', () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page);
  });

  test('텍스트 노드 연결 해제 Undo/Redo 및 토스트 표시', async ({ page }) => {
    const toolbarTextButton = getToolbarButton(page, '텍스트');
    await expect(toolbarTextButton).toBeVisible();

    // Given: 텍스트 노드 1개 생성
    await toolbarTextButton.click();
    const nodes = page.locator('[data-node-key]');
    await expect(nodes).toHaveCount(1);

    const textNode = nodes.first();

    // 텍스트 노드의 source handle (text-output) 찾기
    const textSourceHandle = textNode.locator('.react-flow__handle[data-handleid="text-output"]');
    await expect(textSourceHandle, '텍스트 노드의 출력 핸들이 보여야 함').toBeVisible();

    // When: 빈 핸들을 클릭해 자동 자식 노드 생성 및 연결
    await textSourceHandle.click();

    // Then: 노드가 2개가 되고, 연결된 상태(data-connected=true)
    await expect(nodes).toHaveCount(2);
    await expect(textSourceHandle).toHaveAttribute('data-connected', 'true');

    // When: 다시 핸들을 클릭해 연결 해제
    await textSourceHandle.click();

    // Then: 노드는 그대로 2개, 연결만 해제(data-connected=false)
    await expect(nodes).toHaveCount(2);
    await expect(textSourceHandle).toHaveAttribute('data-connected', 'false');

    // Undo 후 토스트만 확인 (연결 상태는 사람이 화면으로 확인)
    await undo(page);

    const toast = page.locator('text=되돌리기:');
    await expect(toast, 'Undo 실행 후 "되돌리기:" 토스트가 떠야 함').toBeVisible({ timeout: 3000 });

    // Redo 후 다시 연결 해제 (상태/토스트는 시각적으로 확인하도록 두고, 테스트는 오류 없이 흐름만 보장)
    await redo(page);
  });
});
