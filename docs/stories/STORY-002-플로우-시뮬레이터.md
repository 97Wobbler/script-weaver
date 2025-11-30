# STORY-002: 플로우 시뮬레이터 (플레이 모드)

## 📋 개요

기획자가 작성한 대화 분기를 실제 게임처럼 플레이하며 검증할 수 있는 시뮬레이터 기능을 구현합니다. 실제 게임에서 사용하는 `dialogue.html` 위젯을 iframe으로 통합하여, 기획자가 작성한 시나리오의 흐름을 직접 체험하고 버그를 발견하는 핵심 도구입니다.

## 🎯 목표

- 대화 분기를 실제 게임처럼 플레이할 수 있는 모드 제공
- 선택지 분기, 스킵, 이벤트 트리거 등 게임 로직 시뮬레이션
- 현재 진행 위치 시각적 하이라이트
- 실제 게임 위젯(dialogue.html) 재사용으로 일관된 UX 제공

## 📝 상세 요구사항

### 1. 플레이 모드 진입/종료

#### 진입
- **버튼 위치**: 상단 툴바에 "시뮬레이션" 버튼 추가
- **버튼 활성화 조건**:
  - 노드가 선택되지 않았거나 2개 이상 선택된 경우: 버튼 비활성화
  - 정확히 1개의 노드가 선택된 경우: 버튼 활성화
- **시작 노드**: 선택된 노드부터 시뮬레이션 시작
- **모드 전환**: 플레이 모드 진입 시 캔버스 상태 보존 (편집 모드로 복귀 시 원상복구)

#### 종료
- **종료 버튼**: 플레이 모드 상단 툴바에 "시뮬레이션 종료" 버튼
- **ESC 키**: 게임 로직 스킵 시도 (시뮬레이션 종료 아님)
- **모드 전환**: 시뮬레이션 종료 시 편집 모드로 복귀

### 2. dialogue.html 통합

#### iframe 통합
- **방식**: `dialogue.html`을 iframe으로 전체 화면 오버레이로 표시
- **위치**: `public/widgets/dialogue.html` (또는 적절한 경로)
- **postMessage 통신**: 에디터와 dialogue.html 간 양방향 통신

#### 데이터 전달 형식
```typescript
// 에디터 → dialogue.html
{
  type: "init",
  localizeContainer: { [key: string]: string }, // localizationData 그대로 사용
  playerName: "테스트 플레이어", // ((playerName)) 치환자용
  isMobile: false,
  isTablet: false,
  dialogue: {
    type: "text" | "choice" | "input",
    speakerKey: string,
    textKey: string,
    // ... 기타 dialogue 속성
  }
}

// dialogue.html → 에디터
{ type: "next" }
{ type: "selectOption", optionId: string }
{ type: "submit", content: string }
{ type: "requestSkip" }
```

### 3. 시뮬레이션 엔진

#### 노드 탐색 로직
- **시작**: 선택된 노드부터 시작
- **TextDialogue**: `nextNodeKey`로 다음 노드 이동
- **ChoiceDialogue**: 선택된 선택지의 `nextNodeKey`로 이동
- **InputDialogue**: `onSubmitCallbackKey` 처리 후 종료 (현재는 미구현)
- **이벤트 노드**: `childNodeKey`로 연결된 대화 노드로 이동

#### 진행 히스토리
- 콘솔에 노드 경로 로그 출력 (디버깅용)
- 형식: `[시뮬레이션] 노드 이동: {nodeKey} → {nextNodeKey}`

### 4. 게임 로직 시뮬레이션

#### 이벤트 처리

**onEnter**
- **타이밍**: 대화 시작 전
- **표시**: 스낵바 표시
- **동작**: 스낵바 "확인" 버튼 클릭 시 대화 시작

**onShow**
- **타이밍**: 대화 시작 시 (대화 텍스트와 동시)
- **표시**: 토스트 메시지
- **동작**: 자동으로 사라짐 (대화 진행에 영향 없음)

**onExit**
- **타이밍**: 마지막 대화 종료 후
- **표시**: 스낵바 표시
- **동작**: 스낵바 "확인" 버튼 클릭 시 시뮬레이션 종료

**onTrySkip** (3가지 케이스)

1. **이벤트만 연결**
   - 조건: `onTrySkipTarget.targetType === "event"` && 이벤트의 `childNodeKey` 없음
   - 동작: 스낵바 표시 → 확인 클릭 시 시뮬레이션 종료

2. **이벤트 + 대사 연결**
   - 조건: `onTrySkipTarget.targetType === "event"` && 이벤트의 `childNodeKey`가 대화 노드 가리킴
   - 동작: 스낵바 표시 → 확인 클릭 시 다음 대사 진행 (이벤트의 `childNodeKey`로 이동)

3. **대사만 연결**
   - 조건: `onTrySkipTarget.targetType === "dialogue"`
   - 동작: 스낵바 없이 바로 다음 대사 진행

**onSelectedCallbackKey** (선택지 선택 시)
- **타이밍**: 선택지 선택 후
- **표시**: 토스트 메시지 (또는 스낵바, 필요 시)
- **동작**: 콜백 키 표시 후 다음 노드 진행

#### 스킵 기능
- **조건**: `isSkippable !== false` (명시적으로 false가 아니면 스킵 가능)
- **동작**: ESC 키 또는 스킵 버튼 클릭 시 `onTrySkip` 처리
- **시뮬레이션 종료와 분리**: ESC는 게임 로직 스킵, 시뮬레이션 종료는 별도 버튼

### 5. UI/UX

#### 플레이 모드 UI
- **전체 화면 오버레이**: iframe이 전체 화면을 덮음
- **상단 툴바**: 
  - "시뮬레이션 종료" 버튼
  - 현재 진행 중인 노드 정보 표시 (선택적)
- **스낵바 컴포넌트**: 
  - 이벤트 키 표시
  - "확인" 또는 "다음" 버튼
  - 하단 중앙에 표시

#### 현재 노드 하이라이트
- **위치**: 캔버스 (iframe 뒤에 보이도록 z-index 조정)
- **스타일**: 
  - 노란색 테두리 (`border-color: #FFCD2A`)
  - 펄스 애니메이션 (주기적 확대/축소)
- **조건**: 현재 진행 중인 노드만 하이라이트

#### 토스트 메시지
- **onShow 이벤트**: 토스트로 표시
- **위치**: 상단 중앙 또는 우측 상단
- **자동 사라짐**: 3초 후 자동 제거

### 6. 상태 관리

#### 시뮬레이션 상태
- **별도 store 또는 컴포넌트 상태**: 편집 모드와 완전 분리
- **상태 항목**:
  - `isPlaying: boolean` - 플레이 모드 활성화 여부
  - `currentNodeKey: string | null` - 현재 진행 중인 노드
  - `history: string[]` - 지나온 노드 경로 (콘솔 로그용)
  - `pendingEvent: { type: "onEnter" | "onExit" | "onTrySkip", eventKey: string } | null` - 대기 중인 이벤트

#### 편집 모드 분리
- 시뮬레이션 상태 변경이 에디터 상태에 영향 없음
- 시뮬레이션 종료 시 에디터 상태 원상복구

### 7. InputDialogue 지원

- **현재 상태**: 에디터에서 InputDialogue 생성/편집 UI 미구현
- **시뮬레이터**: dialogue.html이 InputDialogue를 지원하므로 시뮬레이터에서도 동작
- **향후**: STORY-003에서 에디터 UI 구현 후 연동 검증 필요
- **TODO**: 에디터 UI 구현 후 시뮬레이터 연동 검증

## ✅ Acceptance Criteria

- [ ] "시뮬레이션" 버튼이 노드 선택 상태에 따라 활성화/비활성화됨
- [ ] 선택된 노드부터 시뮬레이션이 시작됨
- [ ] dialogue.html이 iframe으로 전체 화면에 표시됨
- [ ] 대화 텍스트가 실제 게임처럼 표시됨 (dialogue.html의 텍스트 애니메이션 포함)
- [ ] 선택지 클릭 시 해당 분기로 진행됨
- [ ] TextDialogue는 수동 진행 (클릭/키보드로 다음 노드로 이동)
- [ ] 스킵 기능 동작 (`isSkippable !== false`일 때 ESC로 스킵)
- [ ] onEnter 이벤트: 대화 시작 전 스낵바 표시, 확인 후 대화 시작
- [ ] onShow 이벤트: 대화 시작 시 토스트 표시
- [ ] onExit 이벤트: 마지막 대화 종료 후 스낵바 표시, 확인 후 시뮬레이션 종료
- [ ] onTrySkip 이벤트: 3가지 케이스 모두 정확히 처리됨
- [ ] 현재 진행 노드가 캔버스에서 노란색 테두리 + 펄스 애니메이션으로 하이라이트됨
- [ ] 진행 히스토리가 콘솔에 로그로 출력됨
- [ ] 시뮬레이션 종료 버튼으로 언제든 종료 가능
- [ ] ESC 키는 게임 로직 스킵으로만 동작 (시뮬레이션 종료 아님)
- [ ] 순환 참조가 있어도 무한 루프 허용 (강제 종료 없음)

## 🔗 관련 문서

- PRD: G-03 플로우 시뮬레이터
- TODO: G-03 플로우 시뮬레이터 개발
- Product Brief: 기획자 검증 도구
- 참고 코드:
  - `/Users/whchoi/dev/zep/zep-personal/4_zep_christmas/src/dialogue/DialogueManager.ts`
  - `/Users/whchoi/dev/zep/zep-personal/4_zep_christmas/res/widgets/dialogue.html`

## 📅 예상 작업 시간

**5-7일** (새로운 기능이므로 설계 및 구현 시간 필요)

---

## 구현 세부사항

### 파일 구조
```
src/
  components/
    Simulator/
      SimulatorContainer.tsx      # 플레이 모드 컨테이너
      DialogueIframe.tsx         # dialogue.html iframe 래퍼
      EventSnackbar.tsx          # 이벤트 스낵바 컴포넌트
      SimulatorToolbar.tsx       # 플레이 모드 툴바
  store/
    simulatorStore.ts            # 시뮬레이션 상태 관리 (선택적)
  utils/
    simulatorEngine.ts           # 시뮬레이션 엔진 로직
```

### 주요 구현 포인트

1. **노드 선택 기반 시작**: `selectedNodeKey`가 1개일 때만 시뮬레이션 시작
2. **onTrySkip 케이스 판별**: 이벤트 노드의 `childNodeKey` 존재 여부로 판별
3. **이벤트 스낵바**: 확인 버튼 클릭 시 다음 단계 진행
4. **현재 노드 하이라이트**: React Flow의 노드 스타일 동적 변경
5. **postMessage 통신**: iframe과 부모 창 간 안전한 통신

---

**우선순위**: 🟡 **중간** (사용자 요청 높음, MVP 후 개선)
**스토리 포인트**: 13
