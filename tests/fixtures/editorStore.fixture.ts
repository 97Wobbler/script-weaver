/**
 * EditorStore Test Fixtures
 *
 * v2.0 → v3.0 마이그레이션 테스트용 픽스처
 *
 * Purpose:
 * - v2.0 구버전 데이터 구조 샘플 제공
 * - v3.0 신버전 데이터 구조 샘플 제공
 * - 마이그레이션 테스트 데이터 생성
 */

import type { EditorNodeWrapper } from '@/types/dialogue';

// ===== v2.0 구버전 데이터 구조 (templateData 기반) =====

/**
 * v2.0 EditorStore 데이터 구조
 * @deprecated v3.0에서 제거됨
 */
export interface V2EditorData {
  version: '2.0.0';
  templateData: {
    [templateKey: string]: {
      [sceneKey: string]: {
        [nodeKey: string]: any; // v2.0 노드 구조
      };
    };
  };
  localizationData: {
    [key: string]: string;
  };
}

/**
 * v2.0 샘플 데이터: 단일 텍스트 노드
 */
export function createV2SingleTextNode(): V2EditorData {
  return {
    version: '2.0.0',
    templateData: {
      default: {
        main: {
          node_001: {
            nodeKey: 'node_001',
            dialogue: {
              type: 'text',
              speakerText: 'NPC 상인',
              contentText: '어서 오세요! 무엇을 찾으시나요?',
            },
            position: { x: 100, y: 200 },
            hidden: false,
          },
        },
      },
    },
    localizationData: {
      'template_key_main_npc1_speaker': 'NPC 상인',
      'template_key_main_npc1_text': '어서 오세요! 무엇을 찾으시나요?',
    },
  };
}

/**
 * v2.0 샘플 데이터: 여러 노드와 연결
 */
export function createV2MultipleNodesWithConnections(): V2EditorData {
  return {
    version: '2.0.0',
    templateData: {
      default: {
        main: {
          node_001: {
            nodeKey: 'node_001',
            dialogue: {
              type: 'text',
              speakerText: '엘프 여왕',
              contentText: '우리 숲에 온 것을 환영합니다, 여행자여.',
              nextNodeKey: 'node_002',
            },
            position: { x: 100, y: 100 },
            hidden: false,
          },
          node_002: {
            nodeKey: 'node_002',
            dialogue: {
              type: 'choice',
              speakerText: '여행자',
              contentText: '무엇을 하시겠습니까?',
              choices: {
                choice_1: {
                  choiceKey: 'choice_1',
                  choiceText: '대화하기',
                  nextNodeKey: 'node_003',
                },
                choice_2: {
                  choiceKey: 'choice_2',
                  choiceText: '떠나기',
                  nextNodeKey: '',
                },
              },
            },
            position: { x: 100, y: 300 },
            hidden: false,
          },
          node_003: {
            nodeKey: 'node_003',
            dialogue: {
              type: 'text',
              speakerText: '엘프 여왕',
              contentText: '현명한 선택이군요.',
            },
            position: { x: 100, y: 500 },
            hidden: false,
          },
        },
      },
    },
    localizationData: {
      'template_key_main_queen1_speaker': '엘프 여왕',
      'template_key_main_queen1_text': '우리 숲에 온 것을 환영합니다, 여행자여.',
      'template_key_main_traveler1_speaker': '여행자',
      'template_key_main_traveler1_text': '무엇을 하시겠습니까?',
      'template_key_main_choice1': '대화하기',
      'template_key_main_choice2': '떠나기',
      'template_key_main_queen2_text': '현명한 선택이군요.',
    },
  };
}

// ===== v3.0 신버전 데이터 구조 (nodes 통합) =====

/**
 * v3.0 EditorStore 데이터 구조
 */
export interface V3EditorData {
  version: '3.0.0';
  nodes: {
    [nodeKey: string]: EditorNodeWrapper;
  };
  localizationData: {
    [key: string]: string;
  };
}

/**
 * v3.0 샘플 데이터: 단일 텍스트 노드
 */
export function createV3SingleTextNode(): V3EditorData {
  return {
    version: '3.0.0',
    nodes: {
      node_001: {
        nodeKey: 'node_001',
        nodeType: 'dialogue',
        dialogue: {
          type: 'text',
          speakerText: 'NPC 상인',
          contentText: '어서 오세요! 무엇을 찾으시나요?',
        },
        position: { x: 100, y: 200 },
        hidden: false,
      },
    },
    localizationData: {
      'template_key_main_npc1_speaker': 'NPC 상인',
      'template_key_main_npc1_text': '어서 오세요! 무엇을 찾으시나요?',
    },
  };
}

/**
 * v3.0 샘플 데이터: 여러 노드와 연결
 */
export function createV3MultipleNodesWithConnections(): V3EditorData {
  return {
    version: '3.0.0',
    nodes: {
      node_001: {
        nodeKey: 'node_001',
        nodeType: 'dialogue',
        dialogue: {
          type: 'text',
          speakerText: '엘프 여왕',
          contentText: '우리 숲에 온 것을 환영합니다, 여행자여.',
          nextNodeKey: 'node_002',
        },
        position: { x: 100, y: 100 },
        hidden: false,
      },
      node_002: {
        nodeKey: 'node_002',
        nodeType: 'dialogue',
        dialogue: {
          type: 'choice',
          speakerText: '여행자',
          contentText: '무엇을 하시겠습니까?',
          choices: {
            choice_1: {
              choiceKey: 'choice_1',
              choiceText: '대화하기',
              nextNodeKey: 'node_003',
            },
            choice_2: {
              choiceKey: 'choice_2',
              choiceText: '떠나기',
              nextNodeKey: '',
            },
          },
        },
        position: { x: 100, y: 300 },
        hidden: false,
      },
      node_003: {
        nodeKey: 'node_003',
        nodeType: 'dialogue',
        dialogue: {
          type: 'text',
          speakerText: '엘프 여왕',
          contentText: '현명한 선택이군요.',
        },
        position: { x: 100, y: 500 },
        hidden: false,
      },
    },
    localizationData: {
      'template_key_main_queen1_speaker': '엘프 여왕',
      'template_key_main_queen1_text': '우리 숲에 온 것을 환영합니다, 여행자여.',
      'template_key_main_traveler1_speaker': '여행자',
      'template_key_main_traveler1_text': '무엇을 하시겠습니까?',
      'template_key_main_choice1': '대화하기',
      'template_key_main_choice2': '떠나기',
      'template_key_main_queen2_text': '현명한 선택이군요.',
    },
  };
}

/**
 * v3.0 샘플 데이터: 씬 노드 포함
 */
export function createV3WithSceneNodes(): V3EditorData {
  return {
    version: '3.0.0',
    nodes: {
      scene_001: {
        nodeKey: 'scene_001',
        nodeType: 'scene',
        scene: {
          key: 'opening_scene',
          description: '오프닝 씬',
          startNodeKey: 'node_001',
        },
        position: { x: 50, y: 50 },
        hidden: false,
      },
      node_001: {
        nodeKey: 'node_001',
        nodeType: 'dialogue',
        dialogue: {
          type: 'text',
          speakerText: '나레이터',
          contentText: '게임이 시작됩니다.',
        },
        position: { x: 100, y: 200 },
        hidden: false,
      },
    },
    localizationData: {
      'template_key_main_narrator1_speaker': '나레이터',
      'template_key_main_narrator1_text': '게임이 시작됩니다.',
    },
  };
}

/**
 * v3.0 샘플 데이터: 이벤트 노드 포함
 */
export function createV3WithEventNodes(): V3EditorData {
  return {
    version: '3.0.0',
    nodes: {
      event_001: {
        nodeKey: 'event_001',
        nodeType: 'event',
        event: {
          eventKey: 'on_scene_enter',
          eventType: 'onEnter',
        },
        position: { x: 50, y: 50 },
        hidden: false,
      },
      node_001: {
        nodeKey: 'node_001',
        nodeType: 'dialogue',
        dialogue: {
          type: 'text',
          speakerText: '시스템',
          contentText: '씬에 진입했습니다.',
        },
        position: { x: 100, y: 200 },
        hidden: false,
      },
    },
    localizationData: {
      'template_key_main_system1_speaker': '시스템',
      'template_key_main_system1_text': '씬에 진입했습니다.',
    },
  };
}

// ===== 마이그레이션 검증용 유틸리티 =====

/**
 * v2.0 데이터를 v3.0 형식으로 변환 (예상 결과)
 */
export function migrateV2ToV3(v2Data: V2EditorData): V3EditorData {
  const v3Nodes: V3EditorData['nodes'] = {};

  // templateData[template][scene]의 모든 노드를 nodes로 평탄화
  for (const templateKey in v2Data.templateData) {
    for (const sceneKey in v2Data.templateData[templateKey]) {
      const sceneNodes = v2Data.templateData[templateKey][sceneKey];

      for (const nodeKey in sceneNodes) {
        const v2Node = sceneNodes[nodeKey];

        // v2 노드를 v3 형식으로 변환
        v3Nodes[nodeKey] = {
          nodeKey: v2Node.nodeKey,
          nodeType: 'dialogue', // v2는 모두 dialogue 노드
          dialogue: v2Node.dialogue,
          position: v2Node.position,
          hidden: v2Node.hidden || false,
        } as EditorNodeWrapper;
      }
    }
  }

  return {
    version: '3.0.0',
    nodes: v3Nodes,
    localizationData: v2Data.localizationData,
  };
}

/**
 * 두 데이터 구조가 동일한 노드를 포함하는지 검증
 */
export function assertDataEquality(v2Data: V2EditorData, v3Data: V3EditorData): boolean {
  // 노드 개수 확인
  let v2NodeCount = 0;
  for (const templateKey in v2Data.templateData) {
    for (const sceneKey in v2Data.templateData[templateKey]) {
      v2NodeCount += Object.keys(v2Data.templateData[templateKey][sceneKey]).length;
    }
  }

  const v3NodeCount = Object.keys(v3Data.nodes).length;

  if (v2NodeCount !== v3NodeCount) {
    console.error(`Node count mismatch: v2=${v2NodeCount}, v3=${v3NodeCount}`);
    return false;
  }

  // LocalizationData 키 개수 확인
  const v2LocalizationKeyCount = Object.keys(v2Data.localizationData).length;
  const v3LocalizationKeyCount = Object.keys(v3Data.localizationData).length;

  if (v2LocalizationKeyCount !== v3LocalizationKeyCount) {
    console.error(`Localization key count mismatch: v2=${v2LocalizationKeyCount}, v3=${v3LocalizationKeyCount}`);
    return false;
  }

  return true;
}

// ===== 복잡한 시나리오 픽스처 =====

/**
 * 100개 노드를 가진 대규모 프로젝트 (성능 테스트용)
 */
export function createV3LargeProject(): V3EditorData {
  const nodes: V3EditorData['nodes'] = {};
  const localizationData: V3EditorData['localizationData'] = {};

  for (let i = 0; i < 100; i++) {
    const nodeKey = `node_${String(i).padStart(3, '0')}`;
    const speakerKey = `template_key_main_speaker${i}`;
    const contentKey = `template_key_main_content${i}`;

    nodes[nodeKey] = {
      nodeKey,
      nodeType: 'dialogue',
      dialogue: {
        type: 'text',
        speakerText: `화자 ${i}`,
        contentText: `내용 ${i}`,
        nextNodeKey: i < 99 ? `node_${String(i + 1).padStart(3, '0')}` : undefined,
      },
      position: { x: 100 + (i % 10) * 200, y: 100 + Math.floor(i / 10) * 200 },
      hidden: false,
    } as EditorNodeWrapper;

    localizationData[speakerKey] = `화자 ${i}`;
    localizationData[contentKey] = `내용 ${i}`;
  }

  return {
    version: '3.0.0',
    nodes,
    localizationData,
  };
}
