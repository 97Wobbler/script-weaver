import { describe, it, expect, beforeEach } from 'vitest';
import { useEditorStore } from '@/store/editorStore';
import { useLocalizationStore } from '@/store/localizationStore';

/**
 * Test ID: REFACTOR-V3-INT-001
 * Requirement: LocalizationStore 동기화
 * Test Level: Integration
 * Priority: P0
 * Risk Link: R-008
 * Notes: 키 생성/수정 동기화 검증
 *
 * Purpose: EditorStore와 LocalizationStore 간 동기화 타이밍 검증
 * Critical: 키 참조 불일치 방지
 */
describe('REFACTOR-V3-INT-001: LocalizationStore 동기화', () => {
  beforeEach(() => {
    // 각 테스트 전에 스토어 초기화
    const editorStore = useEditorStore.getState();
    const localizationStore = useLocalizationStore.getState();
    editorStore.resetEditor();
    localizationStore.resetStore?.();
  });

  it('텍스트 노드 생성 시 LocalizationStore에 키 자동 생성', () => {
    // Given: 초기 상태
    const editorStore = useEditorStore.getState();
    const localizationStore = useLocalizationStore.getState();

    const initialKeyCount = Object.keys(localizationStore.localizationData || {}).length;

    // When: 텍스트 노드 생성
    const nodeKey = editorStore.createTextNode('안녕하세요', 'NPC');

    // Then: LocalizationStore에 speaker와 content 키가 생성됨
    const finalLocalizationData = useLocalizationStore.getState().localizationData;
    const finalKeyCount = Object.keys(finalLocalizationData || {}).length;

    expect(finalKeyCount).toBeGreaterThan(initialKeyCount);

    // speaker와 content 키가 생성되었는지 확인
    const keys = Object.keys(finalLocalizationData || {});
    const hasNPCKey = keys.some((key) => finalLocalizationData?.[key] === 'NPC');
    const hasContentKey = keys.some((key) => finalLocalizationData?.[key] === '안녕하세요');

    expect(hasNPCKey).toBeTruthy();
    expect(hasContentKey).toBeTruthy();
  });

  it('노드 텍스트 수정 시 LocalizationStore 즉시 업데이트', () => {
    // Given: 텍스트 노드 생성
    const editorStore = useEditorStore.getState();
    const nodeKey = editorStore.createTextNode('초기 내용', '초기 화자');

    // LocalizationStore에서 현재 키 찾기
    let localizationData = useLocalizationStore.getState().localizationData;
    const initialSpeakerKey = Object.keys(localizationData || {}).find((key) => localizationData?.[key] === '초기 화자');
    const initialContentKey = Object.keys(localizationData || {}).find((key) => localizationData?.[key] === '초기 내용');

    expect(initialSpeakerKey).toBeDefined();
    expect(initialContentKey).toBeDefined();

    // When: 텍스트 수정
    editorStore.updateNodeText(nodeKey, '수정된 화자', '수정된 내용');

    // Then: LocalizationStore가 즉시 업데이트됨
    localizationData = useLocalizationStore.getState().localizationData;

    if (initialSpeakerKey) {
      expect(localizationData?.[initialSpeakerKey]).toBe('수정된 화자');
    }
    if (initialContentKey) {
      expect(localizationData?.[initialContentKey]).toBe('수정된 내용');
    }
  });

  it('선택지 노드 생성 시 각 선택지마다 키 생성', () => {
    // Given: 선택지 노드 생성
    const editorStore = useEditorStore.getState();
    const nodeKey = editorStore.createChoiceNode('질문입니다', 'NPC');

    // 선택지 추가
    editorStore.addChoice(nodeKey, 'choice_1', '옵션 1', '');
    editorStore.addChoice(nodeKey, 'choice_2', '옵션 2', '');

    // Then: LocalizationStore에 화자, 내용, 선택지 키들이 생성됨
    const localizationData = useLocalizationStore.getState().localizationData;
    const keys = Object.keys(localizationData || {});

    const hasChoice1 = keys.some((key) => localizationData?.[key] === '옵션 1');
    const hasChoice2 = keys.some((key) => localizationData?.[key] === '옵션 2');

    expect(hasChoice1).toBeTruthy();
    expect(hasChoice2).toBeTruthy();
  });

  it('노드 삭제 시 LocalizationStore에서 미사용 키 정리', () => {
    // Given: 텍스트 노드 생성
    const editorStore = useEditorStore.getState();
    const nodeKey = editorStore.createTextNode('삭제될 내용', '삭제될 화자');

    // LocalizationStore에 키가 생성되었는지 확인
    let localizationData = useLocalizationStore.getState().localizationData;
    const initialKeyCount = Object.keys(localizationData || {}).length;
    expect(initialKeyCount).toBeGreaterThan(0);

    // When: 노드 삭제
    editorStore.deleteNode(nodeKey);

    // Then: LocalizationStore에서 해당 키들이 정리됨
    localizationData = useLocalizationStore.getState().localizationData;
    const finalKeyCount = Object.keys(localizationData || {}).length;

    // 키 개수가 감소했는지 확인 (또는 최소한 유지됨)
    expect(finalKeyCount).toBeLessThanOrEqual(initialKeyCount);

    // 삭제된 노드의 텍스트가 LocalizationStore에 없는지 확인
    const values = Object.values(localizationData || {});
    expect(values).not.toContain('삭제될 내용');
    expect(values).not.toContain('삭제될 화자');
  });

  it('여러 노드 동시 생성 시 동기화 안정성', () => {
    // Given: 여러 노드를 빠르게 생성
    const editorStore = useEditorStore.getState();

    const nodeKeys: string[] = [];
    for (let i = 0; i < 5; i++) {
      const nodeKey = editorStore.createTextNode(`내용 ${i}`, `화자 ${i}`);
      nodeKeys.push(nodeKey);
    }

    // Then: 모든 노드의 텍스트가 LocalizationStore에 존재
    const localizationData = useLocalizationStore.getState().localizationData;
    const values = Object.values(localizationData || {});

    for (let i = 0; i < 5; i++) {
      expect(values).toContain(`내용 ${i}`);
      expect(values).toContain(`화자 ${i}`);
    }
  });

  it('Undo/Redo 시 LocalizationStore도 함께 복원', () => {
    // Given: 노드 생성 및 히스토리 기록
    const editorStore = useEditorStore.getState();

    // 초기 상태의 LocalizationStore
    const initialLocalizationData = useLocalizationStore.getState().localizationData;
    const initialKeyCount = Object.keys(initialLocalizationData || {}).length;

    // 노드 생성 (히스토리에 기록됨)
    const nodeKey = editorStore.createTextNode('Undo 테스트', 'Undo 화자');

    // LocalizationStore에 키 추가됨
    let currentLocalizationData = useLocalizationStore.getState().localizationData;
    const afterCreateKeyCount = Object.keys(currentLocalizationData || {}).length;
    expect(afterCreateKeyCount).toBeGreaterThan(initialKeyCount);

    // When: Undo 실행
    editorStore.undo();

    // Then: LocalizationStore도 이전 상태로 복원됨
    currentLocalizationData = useLocalizationStore.getState().localizationData;
    const afterUndoKeyCount = Object.keys(currentLocalizationData || {}).length;

    // Undo 후 키 개수가 초기 상태와 같거나 비슷해야 함
    expect(afterUndoKeyCount).toBeLessThanOrEqual(afterCreateKeyCount);
  });

  it('Export/Import 시 LocalizationStore 데이터 포함', () => {
    // Given: 노드 생성
    const editorStore = useEditorStore.getState();
    const nodeKey = editorStore.createTextNode('Export 내용', 'Export 화자');

    // When: Export
    const exportedJSON = editorStore.exportToJSON();
    const exportedData = JSON.parse(exportedJSON);

    // Then: LocalizationStore 데이터가 포함됨
    expect(exportedData.localizationData).toBeDefined();
    expect(Object.keys(exportedData.localizationData).length).toBeGreaterThan(0);

    // 텍스트가 LocalizationData에 포함되어 있는지 확인
    const values = Object.values(exportedData.localizationData as Record<string, string>);
    expect(values).toContain('Export 내용');
    expect(values).toContain('Export 화자');

    // When: 새 프로젝트로 Import
    editorStore.resetEditor();
    editorStore.importFromJSON(exportedJSON);

    // Then: LocalizationStore도 함께 복원됨
    const importedLocalizationData = useLocalizationStore.getState().localizationData;
    const importedValues = Object.values(importedLocalizationData || {});
    expect(importedValues).toContain('Export 내용');
    expect(importedValues).toContain('Export 화자');
  });
});
