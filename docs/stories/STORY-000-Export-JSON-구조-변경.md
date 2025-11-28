# STORY-000: Export JSON 구조 변경 (scenes/nodes 분리)

## 📋 개요

게임 엔진에서 사용할 Export JSON의 데이터 구조를 변경합니다. 기존의 중첩된 구조(`{ [templateKey]: { [sceneKey]: { [nodeKey]: Dialogue } } }`)에서 플랫한 구조(`{ scenes: { [sceneKey]: { startNodeKey: string } }, nodes: Dialogue[] }`)로 변경하여 더 효율적이고 확장 가능한 형식으로 개선합니다.

## 🎯 목표

- Export JSON 구조를 scenes/nodes 분리 형식으로 변경
- 게임 엔진에서 사용하기 편리한 데이터 형식 제공
- 노드 ID를 순번 기반으로 변환 (랜덤 ID → 순번 ID)
- STORY-001 (onEnter/onExit 계산)의 기반 구조 마련

## 📝 현재 vs 변경 후 구조 비교

### 현재 구조 (기존 방식)
```typescript
{
  [templateKey]: {
    [sceneKey]: {
      [nodeKey]: Dialogue
    }
  }
}

// 예시
{
  "default": {
    "main": {
      "node_abc123": { type: "text", ... },
      "node_def456": { type: "choice", ... }
    },
    "shop": {
      "node_ghi789": { type: "text", ... }
    }
  }
}
```

### 변경 후 구조 (새 방식)
```typescript
{
  scenes: {
    [sceneKey]: {
      startNodeKey: string
    }
  },
  nodes: {
    [nodeKey]: Dialogue
  }
}

// 예시
{
  "scenes": {
    "main": { "startNodeKey": "main_0" },
    "shop": { "startNodeKey": "shop_0" }
  },
  "nodes": {
    "main_0": { type: "text", ... },
    "main_1": { type: "choice", ... },
    "shop_0": { type: "text", ... }
  }
}
```

## 📝 상세 요구사항

### 1. Export 함수 수정

#### 1.1 `exportToGameJSON` 함수 재작성
- **입력**: 에디터 state (nodes, sceneNodes, eventNodes)
- **출력**: 새로운 구조의 JSON 문자열
- **변환 로직**:
  1. `sceneNodes`를 순회하여 `scenes` 객체 생성
     - 각 씬의 `startNodeKey` 추출
     - 씬 키는 `sceneKey` 사용
  2. `nodes`를 순회하여 `nodes` 객체 생성
     - 모든 대화 노드를 플랫한 구조로 변환
     - 노드 키는 순번 기반으로 변환 (랜덤 ID → 순번 ID)
  3. 이벤트 노드는 별도 처리 (추후 확장 가능)

#### 1.2 노드 ID 변환 규칙
- **에디터 내부**: 랜덤 ID 사용 (예: `node_abc123`)
- **Export 시**: 순번 기반 ID로 변환
  - 씬별로 순번 부여: `{sceneKey}_{순번}`
  - 예: `main_0`, `main_1`, `main_2`, `shop_0`, `shop_1`
- **변환 맵**: 내부 ID → Export ID 매핑 생성 및 유지

### 2. 씬 메타데이터 추출

#### 2.1 scenes 객체 생성
```typescript
scenes: {
  [sceneKey]: {
    startNodeKey: string  // 변환된 순번 기반 ID
  }
}
```

- `sceneNodes`에서 `startNodeKey` 추출
- `startNodeKey`를 순번 기반 ID로 변환
- 씬 키는 그대로 유지

#### 2.2 씬별 노드 그룹화
- 각 씬에 속한 노드들을 식별
- 씬별로 순번 부여하여 ID 변환
- 씬 간 노드 참조는 변환된 ID로 업데이트

### 3. 노드 데이터 변환

#### 3.1 nextNodeKey 변환
- 모든 `nextNodeKey`를 순번 기반 ID로 변환
- ChoiceDialogue의 각 선택지 `nextNodeKey`도 변환

#### 3.2 이벤트 노드 처리
- 이벤트 노드는 현재 단계에서 제외 (추후 확장)
- 또는 별도 `events` 객체로 분리 (선택적)

### 4. Import 호환성 (선택적)

#### 4.1 기존 형식 지원
- Import 시 기존 형식도 지원 (하위 호환성)
- 자동으로 새 형식으로 변환하여 로드

#### 4.2 형식 감지
- JSON 구조를 분석하여 기존/새 형식 자동 감지
- 적절한 파서 선택

### 5. 타입 정의 추가

#### 5.1 Export 타입 정의
```typescript
export interface GameDialogueExport {
  scenes: {
    [sceneKey: string]: {
      startNodeKey: string;
    };
  };
  nodes: {
    [nodeKey: string]: Dialogue;
  };
}
```

#### 5.2 변환 유틸리티 타입
```typescript
interface NodeIdMapping {
  [internalId: string]: string; // 내부 ID → Export ID
}
```

## ✅ Acceptance Criteria

- [ ] `exportToGameJSON` 함수가 새 구조로 JSON 생성
- [ ] `scenes` 객체에 씬별 `startNodeKey` 포함
- [ ] `nodes` 객체에 모든 대화 노드 플랫 구조로 포함
- [ ] 노드 ID가 순번 기반으로 변환됨 (`{sceneKey}_{순번}`)
- [ ] `nextNodeKey`가 변환된 ID로 업데이트됨
- [ ] ChoiceDialogue의 선택지 `nextNodeKey`도 변환됨
- [ ] Export된 JSON이 유효한 구조를 가짐
- [ ] 기존 Export 테스트 통과 (또는 업데이트)

## 🔗 관련 문서

- 실제 사용 예시: `4_zep_christmas/src/dialogue/Dialogues.ts`
- DialogueManager 예시: `4_zep_christmas/src/dialogue/DialogueManager.ts`
- STORY-001: onEnter/onExit 계산 (이 스토리 완료 후 진행)

## 📅 예상 작업 시간

**2-3일**
- Export 함수 재작성: 1일
- 노드 ID 변환 로직: 0.5일
- 테스트 및 검증: 0.5-1일

---

**우선순위**: 🔥 **최우선** (STORY-001의 선행 작업)
**스토리 포인트**: 5

## 📌 참고사항

### 실제 사용 예시 분석

**변경된 방식의 DialogueManager 사용 패턴:**
```typescript
// 씬 시작
const scene = Dialogues.scenes[sceneKey];
const startNodeKey = scene?.startNodeKey;
const startNode = Dialogues.nodes[startNodeKey];

// 노드 접근
const dialogue = Dialogues.nodes[nodeKey];

// 다음 노드로 이동
if (nextNodeKey && Dialogues.nodes[nextNodeKey]) {
  this.executeShowScript(player, nextNodeKey);
}
```

**주요 개선점:**
1. **접근 단순화**: `Dialogues.nodes[nodeKey]`로 직접 접근
2. **씬 메타데이터 분리**: 씬 정보와 노드 데이터 분리
3. **templateKey 제거**: 단일 템플릿 구조로 단순화
4. **순번 기반 ID**: 읽기 쉽고 디버깅 용이

### 구현 시 주의사항

1. **노드 순서 보장**: 씬별 노드 순번 부여 시 순서 일관성 유지
2. **순환 참조 처리**: 노드 간 참조 변환 시 순환 참조 방지
3. **이벤트 노드**: 현재는 대화 노드만 변환, 이벤트 노드는 추후 확장
4. **성능**: 대량 노드 변환 시 성능 고려

