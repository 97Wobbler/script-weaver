# STORY-003: InputDialogue 노드 생성 및 편집 UI

## 📋 개요

현재 타입 정의만 존재하는 InputDialogue 노드의 실제 생성 및 편집 UI를 구현합니다. 사용자 입력을 받는 노드 타입으로, 정규식, placeholder, maxLength 등 런타임 속성을 지원합니다.

## 🎯 목표

- InputDialogue 노드 생성 기능 제공
- PropertyPanel에서 입력 노드 속성 편집 가능
- Export 시 InputDialogue 데이터 포함

## 📝 상세 요구사항

### 1. 노드 생성
- **툴바 버튼**: "입력 노드 추가" 버튼 추가
- **노드 타입**: `type: "input"`인 InputDialogue 노드 생성
- **기본 구조**: TextDialogue와 유사하나 입력 필드 속성 포함

### 2. InputDialogue 데이터 모델 확장
```typescript
interface InputDialogue extends BaseDialogue {
  type: "input";
  // 입력 필드 속성
  placeholder?: string;
  maxLength?: number;
  pattern?: string; // 정규식
  validationMessage?: string; // 검증 실패 시 메시지
  // 입력값 저장 변수 (선택적)
  variableName?: string;
}
```

### 3. InputNode 컴포넌트
- **시각적 표현**: TextNode와 유사하나 입력 필드 아이콘 표시
- **핸들**: 입력 후 다음 노드 연결 핸들
- **연결**: 입력 검증 성공 시 nextNodeKey로 진행

### 4. PropertyPanel 편집 UI
- **입력 필드 속성**:
  - placeholder 텍스트 입력
  - maxLength 숫자 입력
  - pattern (정규식) 입력
  - validationMessage 입력
  - variableName 입력 (선택적)
- **실시간 검증**: 정규식 패턴 유효성 검사

### 5. Export/Import
- Export JSON에 InputDialogue 포함
- Import 시 InputDialogue 복원

## ✅ Acceptance Criteria

- [ ] 툴바에서 InputDialogue 노드 생성 가능
- [ ] InputNode가 캔버스에 올바르게 렌더링됨
- [ ] PropertyPanel에서 모든 입력 속성 편집 가능
- [ ] 정규식 패턴 유효성 검사 동작
- [ ] Export JSON에 InputDialogue 데이터 포함
- [ ] Import 시 InputDialogue 복원
- [ ] 플로우 시뮬레이터에서 입력 필드 시뮬레이션 (STORY-002와 연동)

## 🔗 관련 문서

- PRD: G-07 InputDialogue 노드 생성 및 런타임 속성 지원
- TODO: G-04 InputDialogue 노드
- 데이터 모델: `docs/02-architecture/data-model.md`

## 📅 예상 작업 시간

**3-4일** (타입 정의는 이미 존재, UI 구현 중심)

---

**우선순위**: 🟡 **중간** (기능 완성도 향상)
**스토리 포인트**: 8


