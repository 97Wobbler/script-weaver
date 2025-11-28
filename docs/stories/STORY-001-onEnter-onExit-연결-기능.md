# STORY-001: onEnter/onExit 콜백 계산 및 표시 기능

## 📋 개요

G-02 씬/이벤트 시스템의 마지막 미완성 기능인 onEnter/onExit 콜백 기능을 구현합니다. **중요**: onEnter/onExit은 별도의 핸들이나 슬롯이 아니라, 플로우 차트에서 노드 연결 관계를 기반으로 **자동 계산**되는 값입니다.

## 🎯 목표

- 플로우 차트에서 대화 노드 앞뒤의 이벤트 노드를 자동 감지하여 onEnter/onExit 계산
- Export 시점에 onEnterCallbackKey/onExitCallbackKey 자동 계산 및 포함
- PropertyPanel에서 읽기 전용으로 onEnter/onExit 정보 표시 (클릭 시 해당 이벤트 선택)

## 📝 핵심 설계 원칙

### 데이터 형식 분리
- **에디터 State**: 노드 연결 관계만 저장 (랜덤 ID 기반)
- **Export 데이터**: onEnter/onExit 계산된 결과 포함 (순번 기반 ID 체계)

### onEnter/onExit 계산 규칙

#### onEnter
- **규칙**: 대화 노드 **앞에** 이벤트 노드가 직접 연결되어 있으면, 그 이벤트가 해당 대화의 onEnter
- **예시**: `이벤트A - 대사1` → 이벤트A는 대사1의 onEnter
- **주의**: 이벤트 노드끼리는 연결 불가 (이미 구현됨)

#### onExit
- **규칙**: 대화 흐름이 끝나고 마지막에 이벤트 노드가 있으면, 그 이벤트가 마지막 대사의 onExit
- **예시**: `대사2 - 이벤트B (종료)` → 이벤트B는 대사2의 onExit
- **조건**: 이벤트 노드 뒤에 연결된 대화 노드가 없어야 함

### onTrySkip 세부 사항
- **이벤트 단독 케이스**: onTrySkip에 연결된 이벤트 노드에 `childNodeKey`가 없으면 단독 발생
- **이벤트+대사 케이스**: `이벤트A - 대사1` 형태로 연결되면, 이벤트A는 대사1의 onEnter로 처리

## 📝 상세 요구사항

### 1. Export 시 onEnter/onExit 계산 로직

#### 1.1 onEnter 계산
```typescript
// 의사코드
function calculateOnEnter(dialogueNode: EditorNodeWrapper, allNodes: Nodes): string | undefined {
  // 대화 노드의 입력 엣지를 찾음
  const incomingEdges = findIncomingEdges(dialogueNode.nodeKey);
  
  // 이벤트 노드에서 직접 연결된 경우
  for (const edge of incomingEdges) {
    const sourceNode = allNodes[edge.source];
    if (sourceNode.nodeType === "event") {
      return sourceNode.eventKey; // 또는 계산된 이벤트 키
    }
  }
  
  return undefined;
}
```

#### 1.2 onExit 계산
```typescript
// 의사코드
function calculateOnExit(dialogueNode: EditorNodeWrapper, allNodes: Nodes): string | undefined {
  // 대화 노드의 출력 엣지를 찾음
  const outgoingEdges = findOutgoingEdges(dialogueNode.nodeKey);
  
  // 다음 노드가 이벤트 노드이고, 그 이벤트 노드에 자식이 없는 경우
  if (dialogueNode.dialogue.type === "text" && dialogueNode.dialogue.nextNodeKey) {
    const nextNode = allNodes[dialogueNode.dialogue.nextNodeKey];
    if (nextNode?.nodeType === "event") {
      const eventNode = nextNode as EventNodeWrapper;
      if (!eventNode.childNodeKey) {
        return eventNode.eventKey; // 또는 계산된 이벤트 키
      }
    }
  }
  
  // ChoiceDialogue의 경우 각 선택지별로 확인
  // ...
  
  return undefined;
}
```

#### 1.3 이벤트 키 생성 규칙
- **수동 입력 우선**: PropertyPanel에서 수동으로 입력한 이벤트 키가 있으면 우선 사용
- **자동 생성**: 없으면 씬 키와 순번을 고려하여 컨벤션에 따라 자동 생성
  - 예: `scene_main_event_001`, `scene_main_event_002`

### 2. PropertyPanel UI

#### 2.1 onEnter/onExit 표시 섹션
- **위치**: onShow 섹션 아래, onTrySkip 섹션 위
- **표시 형식**: 읽기 전용
  ```
  onEnter: [이벤트 키 또는 "없음"]
  onExit: [이벤트 키 또는 "없음"]
  ```
- **인터랙션**: 
  - 이벤트 키 클릭 시 해당 이벤트 노드 선택
  - "없음" 표시 시 클릭 불가

#### 2.2 수동 이벤트 키 입력 (선택적)
- **onEnterCallbackKey**: 수동 입력 필드 (선택적, 우선순위 높음)
- **onExitCallbackKey**: 수동 입력 필드 (선택적, 우선순위 높음)
- **우선순위**: 수동 입력 > 자동 계산

### 3. 데이터 모델

#### 3.1 에디터 State (변경 없음)
- 노드 연결 관계만 저장
- `onEnterCallbackKey`, `onExitCallbackKey`는 에디터 state에 저장하지 않음

#### 3.2 Export 데이터 형식
```typescript
interface GameDialogueExport {
  // ... 기존 필드
  onEnterCallbackKey?: string;  // Export 시 계산
  onExitCallbackKey?: string;   // Export 시 계산
}
```

### 4. Import 처리
- Import 시에는 `onEnterCallbackKey`/`onExitCallbackKey` 고려 불필요
- 노드 연결 관계만 복원하면 됨

## ✅ Acceptance Criteria

- [ ] Export 시 onEnter 자동 계산 로직 구현
- [ ] Export 시 onExit 자동 계산 로직 구현
- [ ] 이벤트 키 수동 입력 우선순위 처리
- [ ] 이벤트 키 자동 생성 로직 (씬 키 + 순번 기반)
- [ ] PropertyPanel에서 onEnter/onExit 읽기 전용 표시
- [ ] PropertyPanel에서 이벤트 키 클릭 시 해당 이벤트 노드 선택
- [ ] Export JSON에 onEnterCallbackKey/onExitCallbackKey 포함
- [ ] onTrySkip 이벤트 단독 케이스 감지 (이벤트 노드에 childNodeKey 없음)

## 🔗 관련 문서

- PRD: G-02 씬/이벤트 시스템
- TODO: G-02 씬/이벤트 시스템 완성
- 아키텍처: `docs/02-architecture/architecture.md`
- 데이터 모델: `docs/02-architecture/data-model.md`

## 📅 예상 작업 시간

**3-4일** (Export 로직 구현 + PropertyPanel UI)

---

**우선순위**: 🔥 **높음** (G-02 완성의 마지막 단계)
**스토리 포인트**: 8

## 📌 참고사항

### 이벤트 노드 연결 제약
- **이벤트 노드끼리는 연결 불가** (이미 구현됨)
- 이벤트 노드는 대화 노드에만 연결 가능
- 이벤트 노드는 단일 자식(`childNodeKey`)만 가질 수 있음

### onShow vs onEnter/onExit
- **onShow**: chip 방식, 대화 표시와 동시 발생, 핸들 없음
- **onEnter/onExit**: 플로우 차트 연결 관계 기반 자동 계산, 별도 핸들/슬롯 없음
