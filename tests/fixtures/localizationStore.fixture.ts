/**
 * LocalizationStore Test Fixtures
 *
 * Purpose:
 * - LocalizationStore 테스트용 샘플 데이터
 * - 키 생성 패턴 검증
 * - 동기화 시나리오 테스트 데이터
 */

import type { LocalizationData } from '@/store/localizationStore';

/**
 * 단일 노드용 LocalizationData
 */
export function createSingleNodeLocalizationData(): LocalizationData {
  return {
    'template_key_main_npc1_speaker': 'NPC 상인',
    'template_key_main_npc1_text': '어서 오세요! 무엇을 찾으시나요?',
  };
}

/**
 * 여러 노드용 LocalizationData
 */
export function createMultipleNodesLocalizationData(): LocalizationData {
  return {
    // 노드 1: 엘프 여왕
    'template_key_main_queen1_speaker': '엘프 여왕',
    'template_key_main_queen1_text': '우리 숲에 온 것을 환영합니다, 여행자여.',

    // 노드 2: 여행자 (선택지)
    'template_key_main_traveler1_speaker': '여행자',
    'template_key_main_traveler1_text': '무엇을 하시겠습니까?',
    'template_key_main_choice1': '대화하기',
    'template_key_main_choice2': '떠나기',
    'template_key_main_choice3': '질문하기',

    // 노드 3: 엘프 여왕 응답
    'template_key_main_queen2_speaker': '엘프 여왕',
    'template_key_main_queen2_text': '현명한 선택이군요.',
  };
}

/**
 * 다국어 LocalizationData (영어 + 한국어)
 */
export function createMultiLanguageLocalizationData(): {
  ko: LocalizationData;
  en: LocalizationData;
} {
  return {
    ko: {
      'template_key_main_npc1_speaker': 'NPC 상인',
      'template_key_main_npc1_text': '어서 오세요! 무엇을 찾으시나요?',
      'template_key_main_choice1': '무기 보기',
      'template_key_main_choice2': '방어구 보기',
      'template_key_main_choice3': '떠나기',
    },
    en: {
      'template_key_main_npc1_speaker': 'NPC Merchant',
      'template_key_main_npc1_text': 'Welcome! What are you looking for?',
      'template_key_main_choice1': 'View Weapons',
      'template_key_main_choice2': 'View Armor',
      'template_key_main_choice3': 'Leave',
    },
  };
}

/**
 * 특수 문자 포함 LocalizationData
 */
export function createSpecialCharactersLocalizationData(): LocalizationData {
  return {
    'template_key_main_special1_speaker': '??? (미지의 존재)',
    'template_key_main_special1_text': '"안녕?" <웃음> & [시스템 메시지]',
    'template_key_main_special2_speaker': "O'Connor",
    'template_key_main_special2_text': 'He said, "Let\'s go!"',
    'template_key_main_special3_text': '한글, English, 日本語, 中文 混合',
  };
}

/**
 * 긴 텍스트 LocalizationData (성능 테스트용)
 */
export function createLongTextLocalizationData(): LocalizationData {
  const longText = '이것은 매우 긴 대사입니다. '.repeat(100) + '게임 대사는 때때로 길어질 수 있습니다.';

  return {
    'template_key_main_long1_speaker': '나레이터',
    'template_key_main_long1_text': longText,
  };
}

/**
 * 빈 값 및 엣지 케이스 LocalizationData
 */
export function createEdgeCaseLocalizationData(): LocalizationData {
  return {
    'template_key_main_empty1_speaker': '',
    'template_key_main_empty1_text': '',
    'template_key_main_whitespace1_speaker': '   ',
    'template_key_main_whitespace1_text': '\n\t  ',
    'template_key_main_single_char': 'A',
  };
}

/**
 * 키 생성 패턴 검증용 데이터
 */
export function createKeyPatternTestData(): {
  nodeKey: string;
  expectedSpeakerKey: string;
  expectedContentKey: string;
  expectedChoiceKeys: string[];
} {
  return {
    nodeKey: 'node_001',
    expectedSpeakerKey: 'template_key_main_node_001_speaker',
    expectedContentKey: 'template_key_main_node_001_text',
    expectedChoiceKeys: [
      'template_key_main_node_001_choice1',
      'template_key_main_node_001_choice2',
      'template_key_main_node_001_choice3',
    ],
  };
}

/**
 * 동기화 시나리오 테스트 데이터
 */
export function createSyncScenarioData(): {
  initial: LocalizationData;
  afterNodeCreation: LocalizationData;
  afterNodeUpdate: LocalizationData;
  afterNodeDeletion: LocalizationData;
} {
  return {
    initial: {
      'template_key_main_npc1_speaker': 'NPC 상인',
      'template_key_main_npc1_text': '어서 오세요!',
    },
    afterNodeCreation: {
      'template_key_main_npc1_speaker': 'NPC 상인',
      'template_key_main_npc1_text': '어서 오세요!',
      'template_key_main_npc2_speaker': '엘프 여왕',
      'template_key_main_npc2_text': '환영합니다.',
    },
    afterNodeUpdate: {
      'template_key_main_npc1_speaker': 'NPC 상인 (수정됨)',
      'template_key_main_npc1_text': '어서 오세요! (수정됨)',
      'template_key_main_npc2_speaker': '엘프 여왕',
      'template_key_main_npc2_text': '환영합니다.',
    },
    afterNodeDeletion: {
      'template_key_main_npc2_speaker': '엘프 여왕',
      'template_key_main_npc2_text': '환영합니다.',
    },
  };
}

/**
 * CSV Export 검증용 데이터
 */
export function createCSVExportTestData(): {
  localizationData: LocalizationData;
  expectedCSV: string;
} {
  const localizationData: LocalizationData = {
    'template_key_main_npc1_speaker': 'NPC 상인',
    'template_key_main_npc1_text': '어서 오세요!',
    'template_key_main_choice1': '구매하기',
  };

  const expectedCSV = `key,ko
template_key_main_npc1_speaker,NPC 상인
template_key_main_npc1_text,어서 오세요!
template_key_main_choice1,구매하기`;

  return {
    localizationData,
    expectedCSV,
  };
}

/**
 * JSON Export 검증용 데이터
 */
export function createJSONExportTestData(): {
  localizationData: LocalizationData;
  expectedJSON: string;
} {
  const localizationData: LocalizationData = {
    'template_key_main_npc1_speaker': 'NPC 상인',
    'template_key_main_npc1_text': '어서 오세요!',
  };

  const expectedJSON = JSON.stringify(
    {
      'template_key_main_npc1_speaker': 'NPC 상인',
      'template_key_main_npc1_text': '어서 오세요!',
    },
    null,
    2
  );

  return {
    localizationData,
    expectedJSON,
  };
}
