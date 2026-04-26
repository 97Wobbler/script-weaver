import fs from 'node:fs';
import { test, expect } from '@playwright/test';

const localizationData = {
  'story_npc_1': 'Guide',
  'story_line_1': 'Welcome to the round trip.',
  'story_line_2': 'Choose a path.',
  'story_choice_1': 'Open the gate',
  'story_line_3': 'Enter the access code.',
};

const nodes = {
  'scene_01': {
    nodeKey: 'scene_01',
    nodeType: 'scene',
    scene: {
      key: 'intro',
      description: 'Intro scene',
      startNodeKey: 'dialogue_text',
    },
    position: { x: 40, y: 80 },
    hidden: false,
  },
  'dialogue_text': {
    nodeKey: 'dialogue_text',
    nodeType: 'dialogue',
    dialogue: {
      type: 'text',
      speakerText: 'Guide',
      contentText: 'Welcome to the round trip.',
      speakerKeyRef: 'story_npc_1',
      textKeyRef: 'story_line_1',
      nextNodeKey: 'event_open',
      speed: 'NORMAL',
    },
    position: { x: 260, y: 80 },
    hidden: false,
  },
  'event_open': {
    nodeKey: 'event_open',
    nodeType: 'event',
    event: {
      eventKey: 'open_gate',
      description: 'Open gate event',
    },
    childNodeKey: 'dialogue_choice',
    position: { x: 500, y: 80 },
    hidden: false,
  },
  'dialogue_choice': {
    nodeKey: 'dialogue_choice',
    nodeType: 'dialogue',
    dialogue: {
      type: 'choice',
      speakerText: 'Guide',
      contentText: 'Choose a path.',
      speakerKeyRef: 'story_npc_1',
      textKeyRef: 'story_line_2',
      choices: {
        accept: {
          choiceText: 'Open the gate',
          textKeyRef: 'story_choice_1',
          nextNodeKey: 'dialogue_input',
        },
      },
      shuffle: true,
    },
    position: { x: 740, y: 80 },
    hidden: false,
  },
  'dialogue_input': {
    nodeKey: 'dialogue_input',
    nodeType: 'dialogue',
    dialogue: {
      type: 'input',
      speakerText: 'Guide',
      contentText: 'Enter the access code.',
      speakerKeyRef: 'story_npc_1',
      textKeyRef: 'story_line_3',
      placeholder: 'Code',
      maxLength: 8,
      pattern: '^[A-Z0-9]+$',
      nextTarget: {
        targetType: 'condition-router',
        targetKey: 'router_code',
      },
    },
    position: { x: 980, y: 80 },
    hidden: false,
  },
  'router_code': {
    nodeKey: 'router_code',
    nodeType: 'condition-router',
    router: {
      type: 'condition-router',
      conditions: {
        valid_code: {
          description: 'Code is valid',
          nextTarget: {
            targetType: 'dialogue',
            targetKey: 'dialogue_text',
          },
        },
      },
      defaultNextTarget: {
        targetType: 'event',
        targetKey: 'event_open',
      },
      position: { x: 1220, y: 80 },
    },
    position: { x: 1220, y: 80 },
    hidden: false,
  },
};

const installProjectState = async (page: import('@playwright/test').Page) => {
  await page.addInitScript(({ nodes, localizationData }) => {
    window.localStorage.setItem(
      'script-weaver-editor',
      JSON.stringify({
        state: {
          templateName: 'story_011_roundtrip',
          selectedNodeKey: undefined,
          selectedNodeKeys: [],
          nodes,
          templateData: {},
          currentTemplate: 'default',
          currentScene: 'main',
          sceneNodes: {},
          eventNodes: {},
          history: [],
          historyIndex: 0,
          isUndoRedoInProgress: false,
        },
        version: 1,
      })
    );
    window.localStorage.setItem(
      'localization-store',
      JSON.stringify({
        state: {
          localizationData,
          lastSpeakerId: 1,
          lastLineId: 3,
          lastChoiceId: 1,
          editorStoreRef: null,
        },
        version: 1,
      })
    );
    window.localStorage.setItem('script-weaver-localization', '{"seeded":true}');
  }, { nodes, localizationData });
};

const gotoScriptWeaver = async (page: import('@playwright/test').Page) => {
  const baseURL = process.env.SCRIPT_WEAVER_E2E_URL?.replace(/\/$/, '');
  await page.goto(baseURL ? `${baseURL}/script-weaver/` : '/script-weaver/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('ScriptWeaver')).toBeVisible();
};

const importProjectJSON = async (page: import('@playwright/test').Page, json: string) => {
  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toContain('JSON 파일을 성공적으로 가져왔습니다');
    await dialog.accept();
  });

  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /열기/ }).click();
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles({
    name: 'story-011-import.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json),
  });
};

test.describe('STORY-011-E2E-001: v3 project export/import round trip', () => {
  test('exports v3 nodes and localizationData, then imports them intact', async ({ page }) => {
    await installProjectState(page);
    await gotoScriptWeaver(page);

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /저장/ }).click();
    const download = await downloadPromise;
    const exportedPath = await download.path();
    expect(exportedPath).toBeTruthy();

    const exportedJSON = fs.readFileSync(exportedPath!, 'utf-8');
    const exported = JSON.parse(exportedJSON);

    expect(exported.version).toBe('3.0.0');
    expect(exported.templateName).toBe('story_011_roundtrip');
    expect(exported.metadata.totalNodes).toBe(Object.keys(nodes).length);
    expect(exported.nodes).toBeDefined();
    expect(exported.localizationData).toEqual(localizationData);
    expect(Object.values(exported.nodes).map((node: any) => node.nodeType).sort()).toEqual([
      'condition-router',
      'dialogue',
      'dialogue',
      'dialogue',
      'event',
      'scene',
    ]);

    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await page.waitForLoadState('networkidle');

    await importProjectJSON(page, exportedJSON);

    await page.waitForFunction(() => {
      const rawEditor = window.localStorage.getItem('script-weaver-editor');
      const rawLocalization = window.localStorage.getItem('localization-store');
      if (!rawEditor || !rawLocalization) return false;

      const editor = JSON.parse(rawEditor).state;
      const localization = JSON.parse(rawLocalization).state.localizationData;
      return Object.keys(editor.nodes || {}).length === 6 && localization?.story_line_3 === 'Enter the access code.';
    });

    const restored = await page.evaluate(() => {
      const editor = JSON.parse(window.localStorage.getItem('script-weaver-editor') || '{}').state;
      const localization = JSON.parse(window.localStorage.getItem('localization-store') || '{}').state.localizationData;
      return { editor, localization };
    });

    expect(Object.keys(restored.editor.nodes)).toHaveLength(Object.keys(nodes).length);
    expect(restored.editor.nodes.dialogue_text.dialogue.type).toBe('text');
    expect(restored.editor.nodes.dialogue_choice.dialogue.type).toBe('choice');
    expect(restored.editor.nodes.dialogue_input.dialogue.type).toBe('input');
    expect(restored.editor.nodes.scene_01.nodeType).toBe('scene');
    expect(restored.editor.nodes.event_open.nodeType).toBe('event');
    expect(restored.editor.nodes.router_code.nodeType).toBe('condition-router');
    expect(restored.editor.nodes.router_code.position).toEqual({ x: 1220, y: 80 });
    expect(restored.editor.nodes.dialogue_input.position).toEqual({ x: 980, y: 80 });
    expect(restored.localization).toEqual(localizationData);
  });

  test('imports legacy v2 templateData into the active v3 nodes map', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.clear());
    await gotoScriptWeaver(page);

    const legacyProject = {
      version: '2.0.0',
      templateData: {
        legacy_template: {
          main: {
            legacy_text: {
              nodeKey: 'legacy_text',
              nodeType: 'dialogue',
              dialogue: {
                type: 'text',
                speakerText: 'Legacy Guide',
                contentText: 'Legacy line',
                speakerKeyRef: 'legacy_npc_1',
                textKeyRef: 'legacy_line_1',
              },
              position: { x: 120, y: 240 },
              hidden: false,
            },
          },
        },
      },
      localizationData: {
        legacy_npc_1: 'Legacy Guide',
        legacy_line_1: 'Legacy line',
      },
      metadata: {
        exportedAt: '2026-04-26T00:00:00.000Z',
        totalNodes: 1,
        totalKeys: 2,
      },
    };

    await importProjectJSON(page, JSON.stringify(legacyProject));

    await page.waitForFunction(() => {
      const rawEditor = window.localStorage.getItem('script-weaver-editor');
      const rawLocalization = window.localStorage.getItem('localization-store');
      if (!rawEditor || !rawLocalization) return false;

      const editor = JSON.parse(rawEditor).state;
      const localization = JSON.parse(rawLocalization).state.localizationData;
      return editor.nodes?.legacy_text?.nodeType === 'dialogue' && localization?.legacy_line_1 === 'Legacy line';
    });

    const restored = await page.evaluate(() => {
      const editor = JSON.parse(window.localStorage.getItem('script-weaver-editor') || '{}').state;
      const localization = JSON.parse(window.localStorage.getItem('localization-store') || '{}').state.localizationData;
      return { editor, localization };
    });

    expect(restored.editor.nodes.legacy_text.dialogue.type).toBe('text');
    expect(restored.editor.nodes.legacy_text.position).toEqual({ x: 120, y: 240 });
    expect(restored.editor.currentTemplate).toBe('legacy_template');
    expect(restored.localization.legacy_line_1).toBe('Legacy line');
  });
});
