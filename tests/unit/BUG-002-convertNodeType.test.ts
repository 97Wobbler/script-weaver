/**
 * BUG-002: Text/Choice/Input 타입 변환 로직 테스트
 * 
 * 6가지 변환 케이스 모두 테스트:
 * - Text → Choice
 * - Text → Input
 * - Choice → Text
 * - Choice → Input
 * - Input → Text
 * - Input → Choice
 * 
 * 공통 필드 보존 확인:
 * - speakerText, contentText, speakerKeyRef, textKeyRef, speed
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useEditorStore } from '@/store/editorStore';
import type { EditorNodeWrapper, TextDialogue, ChoiceDialogue, InputDialogue } from '@/types/dialogue';

describe('BUG-002: convertNodeType - Dialogue 3종 타입 변환', () => {
  beforeEach(() => {
    // 스토어 초기화
    const state = useEditorStore.getState();
    state.resetEditor();
  });

  const getDialogueNode = (nodeKey: string): EditorNodeWrapper | undefined => {
    const store = useEditorStore.getState();
    const node = store.nodes[nodeKey];
    if (node && node.nodeType === 'dialogue') {
      return node as EditorNodeWrapper;
    }
    return undefined;
  };

  describe('Text 노드에서 변환', () => {
    it('Text → Choice: 공통 필드 보존 및 선택지 생성', () => {
      // Given: Text 노드 생성
      let store = useEditorStore.getState();
      const textNodeKey = store.createTextNode('테스트 내용', '테스트 화자');
      store = useEditorStore.getState();

      // When: Text → Choice 변환
      store.convertNodeType(textNodeKey, 'choice');
      store = useEditorStore.getState();

      // Then: 변환 확인
      const convertedNode = getDialogueNode(textNodeKey);
      expect(convertedNode).toBeDefined();
      expect(convertedNode?.dialogue.type).toBe('choice');

      const choiceDialogue = convertedNode?.dialogue as ChoiceDialogue;
      // 공통 필드 보존
      expect(choiceDialogue.speakerText).toBe('테스트 화자');
      expect(choiceDialogue.contentText).toBe('테스트 내용');
      // 선택지 생성 확인
      expect(Object.keys(choiceDialogue.choices).length).toBeGreaterThanOrEqual(1);
    });

    it('Text → Choice: 기존 nextNodeKey를 첫 번째 선택지 연결로 보존', () => {
      let store = useEditorStore.getState();
      const textNodeKey = store.createTextNode('테스트 내용', '테스트 화자');
      const targetNodeKey = store.createTextNode('다음 내용', '다음 화자');
      store = useEditorStore.getState();
      store.connectNodes(textNodeKey, targetNodeKey);

      store = useEditorStore.getState();
      store.convertNodeType(textNodeKey, 'choice');
      store = useEditorStore.getState();

      const convertedNode = getDialogueNode(textNodeKey);
      const choiceDialogue = convertedNode?.dialogue as ChoiceDialogue;
      expect(choiceDialogue.choices.choice_1.nextNodeKey).toBe(targetNodeKey);
    });

    it('Text → Input: 공통 필드 보존 및 입력 속성 생성', () => {
      // Given: Text 노드 생성
      let store = useEditorStore.getState();
      const textNodeKey = store.createTextNode('테스트 내용', '테스트 화자');
      store = useEditorStore.getState();

      // When: Text → Input 변환
      store.convertNodeType(textNodeKey, 'input');
      store = useEditorStore.getState();

      // Then: 변환 확인
      const convertedNode = getDialogueNode(textNodeKey);
      expect(convertedNode).toBeDefined();
      expect(convertedNode?.dialogue.type).toBe('input');

      const inputDialogue = convertedNode?.dialogue as InputDialogue;
      // 공통 필드 보존
      expect(inputDialogue.speakerText).toBe('테스트 화자');
      expect(inputDialogue.contentText).toBe('테스트 내용');
      // 입력 속성 기본값 확인
      expect(inputDialogue.placeholder).toBe('');
      expect(inputDialogue.maxLength).toBe(100);
    });
  });

  describe('Choice 노드에서 변환', () => {
    it('Choice → Text: 공통 필드 보존', () => {
      // Given: Choice 노드 생성 - createChoiceNode(contentText, speakerText)
      let store = useEditorStore.getState();
      const choiceNodeKey = store.createChoiceNode('선택 내용', '선택 화자');
      store = useEditorStore.getState();

      // When: Choice → Text 변환
      store.convertNodeType(choiceNodeKey, 'text');
      store = useEditorStore.getState();

      // Then: 변환 확인
      const convertedNode = getDialogueNode(choiceNodeKey);
      expect(convertedNode).toBeDefined();
      expect(convertedNode?.dialogue.type).toBe('text');

      const textDialogue = convertedNode?.dialogue as TextDialogue;
      // 공통 필드 보존
      expect(textDialogue.speakerText).toBe('선택 화자');
      expect(textDialogue.contentText).toBe('선택 내용');
    });

    it('Choice → Input: 공통 필드 보존 및 입력 속성 생성', () => {
      // Given: Choice 노드 생성 - createChoiceNode(contentText, speakerText)
      let store = useEditorStore.getState();
      const choiceNodeKey = store.createChoiceNode('선택 내용', '선택 화자');
      store = useEditorStore.getState();

      // When: Choice → Input 변환
      store.convertNodeType(choiceNodeKey, 'input');
      store = useEditorStore.getState();

      // Then: 변환 확인
      const convertedNode = getDialogueNode(choiceNodeKey);
      expect(convertedNode).toBeDefined();
      expect(convertedNode?.dialogue.type).toBe('input');

      const inputDialogue = convertedNode?.dialogue as InputDialogue;
      // 공통 필드 보존
      expect(inputDialogue.speakerText).toBe('선택 화자');
      expect(inputDialogue.contentText).toBe('선택 내용');
      // 입력 속성 기본값 확인
      expect(inputDialogue.maxLength).toBe(100);
    });

    it('Choice → Input: 첫 번째 선택지 연결을 nextTarget으로 보존', () => {
      let store = useEditorStore.getState();
      const choiceNodeKey = store.createChoiceNode('선택 내용', '선택 화자');
      const targetNodeKey = store.createTextNode('다음 내용', '다음 화자');
      store = useEditorStore.getState();
      store.connectNodes(choiceNodeKey, targetNodeKey, 'choice_1');

      store = useEditorStore.getState();
      store.convertNodeType(choiceNodeKey, 'input');
      store = useEditorStore.getState();

      const convertedNode = getDialogueNode(choiceNodeKey);
      const inputDialogue = convertedNode?.dialogue as InputDialogue;
      expect(inputDialogue.nextTarget).toEqual({
        targetType: 'dialogue',
        targetKey: targetNodeKey,
      });
    });
  });

  describe('Input 노드에서 변환', () => {
    it('Input → Text: 공통 필드 보존', () => {
      // Given: Text 노드를 Input으로 변환하여 Input 노드 생성
      let store = useEditorStore.getState();
      const nodeKey = store.createTextNode('입력 안내', '입력 화자');
      store = useEditorStore.getState();
      store.convertNodeType(nodeKey, 'input');
      store = useEditorStore.getState();
      
      // 변환 전 Input 노드 확인
      const inputNode = getDialogueNode(nodeKey);
      expect(inputNode?.dialogue.type).toBe('input');

      // When: Input → Text 변환
      store.convertNodeType(nodeKey, 'text');
      store = useEditorStore.getState();

      // Then: 변환 확인
      const convertedNode = getDialogueNode(nodeKey);
      expect(convertedNode).toBeDefined();
      expect(convertedNode?.dialogue.type).toBe('text');

      const textDialogue = convertedNode?.dialogue as TextDialogue;
      // 공통 필드 보존
      expect(textDialogue.speakerText).toBe('입력 화자');
      expect(textDialogue.contentText).toBe('입력 안내');
    });

    it('Input → Choice: 공통 필드 보존 및 선택지 생성', () => {
      // Given: Text 노드를 Input으로 변환하여 Input 노드 생성
      let store = useEditorStore.getState();
      const nodeKey = store.createTextNode('입력 안내', '입력 화자');
      store = useEditorStore.getState();
      store.convertNodeType(nodeKey, 'input');
      store = useEditorStore.getState();

      // When: Input → Choice 변환
      store.convertNodeType(nodeKey, 'choice');
      store = useEditorStore.getState();

      // Then: 변환 확인
      const convertedNode = getDialogueNode(nodeKey);
      expect(convertedNode).toBeDefined();
      expect(convertedNode?.dialogue.type).toBe('choice');

      const choiceDialogue = convertedNode?.dialogue as ChoiceDialogue;
      // 공통 필드 보존
      expect(choiceDialogue.speakerText).toBe('입력 화자');
      expect(choiceDialogue.contentText).toBe('입력 안내');
      // 선택지 생성 확인
      expect(Object.keys(choiceDialogue.choices).length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('같은 타입으로 변환 시 무시', () => {
    it('Text → Text: 아무 변화 없음', () => {
      let store = useEditorStore.getState();
      const textNodeKey = store.createTextNode('내용', '화자');
      
      store = useEditorStore.getState();
      const originalNode = getDialogueNode(textNodeKey);

      // When: 같은 타입으로 변환 시도
      store.convertNodeType(textNodeKey, 'text');
      store = useEditorStore.getState();

      // Then: 변화 없음
      const afterNode = getDialogueNode(textNodeKey);
      expect(afterNode?.dialogue.type).toBe('text');
      expect(afterNode?.dialogue.contentText).toBe(originalNode?.dialogue.contentText);
    });
  });

  describe('speed 필드 보존', () => {
    it('변환 시 speed 필드가 보존됨', () => {
      let store = useEditorStore.getState();
      const textNodeKey = store.createTextNode('내용', '화자');
      
      // speed 설정
      store = useEditorStore.getState();
      store.updateDialogue(textNodeKey, { speed: 'SLOW' });
      
      store = useEditorStore.getState();
      const originalNode = getDialogueNode(textNodeKey);
      expect(originalNode?.dialogue.speed).toBe('SLOW');

      // When: Text → Choice 변환
      store.convertNodeType(textNodeKey, 'choice');
      store = useEditorStore.getState();

      // Then: speed 보존
      const convertedNode = getDialogueNode(textNodeKey);
      expect(convertedNode?.dialogue.speed).toBe('SLOW');

      // When: Choice → Input 변환
      store.convertNodeType(textNodeKey, 'input');
      store = useEditorStore.getState();

      // Then: speed 여전히 보존
      const inputNode = getDialogueNode(textNodeKey);
      expect(inputNode?.dialogue.speed).toBe('SLOW');
    });
  });

  describe('전체 순환 변환 테스트', () => {
    it('Text → Choice → Input → Text 순환 변환 시 공통 필드 보존', () => {
      // Given
      let store = useEditorStore.getState();
      const nodeKey = store.createTextNode('원본 내용', '원본 화자');
      store = useEditorStore.getState();
      store.updateDialogue(nodeKey, { speed: 'FAST' });

      // Text → Choice
      store = useEditorStore.getState();
      store.convertNodeType(nodeKey, 'choice');
      store = useEditorStore.getState();
      expect(getDialogueNode(nodeKey)?.dialogue.type).toBe('choice');
      expect(getDialogueNode(nodeKey)?.dialogue.speakerText).toBe('원본 화자');
      expect(getDialogueNode(nodeKey)?.dialogue.contentText).toBe('원본 내용');
      expect(getDialogueNode(nodeKey)?.dialogue.speed).toBe('FAST');

      // Choice → Input
      store.convertNodeType(nodeKey, 'input');
      store = useEditorStore.getState();
      expect(getDialogueNode(nodeKey)?.dialogue.type).toBe('input');
      expect(getDialogueNode(nodeKey)?.dialogue.speakerText).toBe('원본 화자');
      expect(getDialogueNode(nodeKey)?.dialogue.contentText).toBe('원본 내용');
      expect(getDialogueNode(nodeKey)?.dialogue.speed).toBe('FAST');

      // Input → Text (원래대로)
      store.convertNodeType(nodeKey, 'text');
      store = useEditorStore.getState();
      expect(getDialogueNode(nodeKey)?.dialogue.type).toBe('text');
      expect(getDialogueNode(nodeKey)?.dialogue.speakerText).toBe('원본 화자');
      expect(getDialogueNode(nodeKey)?.dialogue.contentText).toBe('원본 내용');
      expect(getDialogueNode(nodeKey)?.dialogue.speed).toBe('FAST');
    });
  });
});
