import { test, expect, Page } from '@playwright/test';

/**
 * STORY-014 E2E Tests: 씬/이벤트 노드 키 중복 방지 및 자동 재명명
 *
 * AC-1: 씬 노드를 복사/붙여넣기 해도 sceneKey가 항상 유일하게 유지된다.
 * AC-2: 이벤트 노드를 복사/붙여넣기 해도 eventKey가 항상 유일하게 유지된다.
 * AC-3: 동일 템플릿 내에서 sceneKey/eventKey 중복이 발생하지 않는다.
 * AC-4: 중복 키가 있는 기존 프로젝트를 열었을 때, 사용자가 상황을 인지하거나 자동으로 정리되는 전략이 정의되어 있다.
 */

test.describe('STORY-014: 씬/이벤트 노드 키 중복 방지', () => {
  let page: Page;

  test.beforeEach(async ({ page: p }) => {
    page = p;
    await page.goto('http://localhost:5173');
    await page.waitForLoadState('networkidle');
    
    // 초기 상태 정리
    await page.evaluate(() => {
      localStorage.clear();
      window.location.reload();
    });
    await page.waitForLoadState('networkidle');
  });

  test('@p0 씬 노드 복사/붙여넣기 시 sceneKey 자동 재명명', async () => {
    // 1. 씬 노드 생성
    const addSceneBtn = page.locator('button:has-text("씬")').first();
    if (await addSceneBtn.isVisible()) {
      await addSceneBtn.click();
      await page.waitForTimeout(500);

      // 2. 씬 노드 선택 및 복사
      const sceneNode = page.locator('[data-node-key]').first();
      await sceneNode.click();
      await page.waitForTimeout(200);
      
      // Cmd+C로 복사
      await page.keyboard.press('Meta+C');
      await page.waitForTimeout(200);

      // 3. 붙여넣기
      await page.keyboard.press('Meta+V');
      await page.waitForTimeout(500);

      // 4. 노드 상태 확인 - sceneKey가 중복되지 않았는지 검증
      const nodes = await page.evaluate(() => {
        const state = (window as any).__EDITOR_STORE__?.getState?.();
        if (!state?.nodes) return [];
        
        const sceneNodes = Object.values(state.nodes).filter(
          (n: any) => n.nodeType === 'scene'
        );
        
        return sceneNodes.map((n: any) => ({
          nodeKey: n.nodeKey,
          sceneKey: n.scene?.key,
        }));
      });

      // 5. sceneKey 중복 검증
      const sceneKeys = nodes.map((n) => n.sceneKey).filter(Boolean);
      const uniqueSceneKeys = new Set(sceneKeys);
      expect(uniqueSceneKeys.size).toBe(sceneKeys.length);
      
      // 6. 최소 2개의 씬 노드가 있어야 함 (원본 + 복사본)
      expect(nodes.length).toBeGreaterThanOrEqual(2);
    }
  });

  test('@p0 이벤트 노드 복사/붙여넣기 시 eventKey 자동 재명명', async () => {
    // 1. 이벤트 노드 생성
    const addEventBtn = page.locator('button:has-text("이벤트")').first();
    if (await addEventBtn.isVisible()) {
      await addEventBtn.click();
      await page.waitForTimeout(500);

      // 2. 이벤트 노드 선택 및 복사
      const eventNode = page.locator('[data-node-key]').first();
      await eventNode.click();
      await page.waitForTimeout(200);
      
      // Cmd+C로 복사
      await page.keyboard.press('Meta+C');
      await page.waitForTimeout(200);

      // 3. 붙여넣기
      await page.keyboard.press('Meta+V');
      await page.waitForTimeout(500);

      // 4. 노드 상태 확인 - eventKey가 중복되지 않았는지 검증
      const nodes = await page.evaluate(() => {
        const state = (window as any).__EDITOR_STORE__?.getState?.();
        if (!state?.nodes) return [];
        
        const eventNodes = Object.values(state.nodes).filter(
          (n: any) => n.nodeType === 'event'
        );
        
        return eventNodes.map((n: any) => ({
          nodeKey: n.nodeKey,
          eventKey: n.event?.eventKey,
        }));
      });

      // 5. eventKey 중복 검증
      const eventKeys = nodes.map((n) => n.eventKey).filter(Boolean);
      const uniqueEventKeys = new Set(eventKeys);
      expect(uniqueEventKeys.size).toBe(eventKeys.length);
      
      // 6. 최소 2개의 이벤트 노드가 있어야 함 (원본 + 복사본)
      expect(nodes.length).toBeGreaterThanOrEqual(2);
    }
  });

  test('@p1 다중 씬/이벤트 노드 동시 복사/붙여넣기', async () => {
    // 1. 씬 노드와 이벤트 노드 생성
    const addSceneBtn = page.locator('button:has-text("씬")').first();
    const addEventBtn = page.locator('button:has-text("이벤트")').first();
    
    if (await addSceneBtn.isVisible() && await addEventBtn.isVisible()) {
      await addSceneBtn.click();
      await page.waitForTimeout(300);
      await addEventBtn.click();
      await page.waitForTimeout(300);

      // 2. 다중 선택 (Shift+Click)
      const nodes = page.locator('[data-node-key]');
      const count = await nodes.count();
      if (count >= 2) {
        await nodes.nth(0).click();
        await page.keyboard.down('Shift');
        await nodes.nth(1).click();
        await page.keyboard.up('Shift');
        await page.waitForTimeout(200);

        // 3. 복사 및 붙여넣기
        await page.keyboard.press('Meta+C');
        await page.waitForTimeout(200);
        await page.keyboard.press('Meta+V');
        await page.waitForTimeout(500);

        // 4. 모든 키가 유일한지 검증
        const allNodes = await page.evaluate(() => {
          const state = (window as any).__EDITOR_STORE__?.getState?.();
          if (!state?.nodes) return { scenes: [], events: [] };
          
          const sceneNodes = Object.values(state.nodes).filter(
            (n: any) => n.nodeType === 'scene'
          );
          const eventNodes = Object.values(state.nodes).filter(
            (n: any) => n.nodeType === 'event'
          );
          
          return {
            scenes: sceneNodes.map((n: any) => n.scene?.key).filter(Boolean),
            events: eventNodes.map((n: any) => n.event?.eventKey).filter(Boolean),
          };
        });

        // sceneKey 중복 검증
        const uniqueSceneKeys = new Set(allNodes.scenes);
        expect(uniqueSceneKeys.size).toBe(allNodes.scenes.length);

        // eventKey 중복 검증
        const uniqueEventKeys = new Set(allNodes.events);
        expect(uniqueEventKeys.size).toBe(allNodes.events.length);
      }
    }
  });
});
