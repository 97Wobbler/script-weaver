# STORY-001: onEnter/onExit 콜백 연결 기능 구현

## 📋 개요

G-02 씬/이벤트 시스템의 마지막 미완성 기능인 onEnter/onExit 콜백 연결 기능을 구현합니다. 현재 onTrySkip과 onShow는 구현되어 있으나, onEnter/onExit는 타입 정의만 존재하고 실제 연결 UI/UX가 없습니다.

## 🎯 목표

- 대화 노드 진입 시(onEnter)와 종료 시(onExit) 이벤트 노드 연결 기능 제공
- 기존 onTrySkip/onShow와 일관된 UX 패턴 유지
- PropertyPanel에서 콜백 키 직접 입력/편집 지원

## 📝 상세 요구사항

### 1. 노드 핸들 추가
- **TextNode**: onEnter 핸들(상단), onExit 핸들(하단) 추가
- **ChoiceNode**: onEnter 핸들(상단), onExit 핸들(하단) 추가
- 핸들 스타일: 기존 onTrySkip 핸들과 동일한 디자인 패턴
- 연결 상태 시각화: 연결됨(파란색) / 미연결(회색)

### 2. Canvas 연결 처리
- `handleConnect`에 onEnter/onExit 연결 케이스 추가
- 이벤트 노드 또는 대화 노드 연결 허용 (onTrySkip과 동일)
- 단일 연결만 허용 (기존 연결 덮어쓰기)

### 3. PropertyPanel UI
- onEnter/onExit 콜백 키 입력 필드 추가
- 연결된 노드 표시 및 해제 버튼
- 이벤트 칩 표시 (onShow와 유사한 패턴)

### 4. 데이터 모델
- `BaseDialogue`의 `onEnterCallbackKey`, `onExitCallbackKey` 활용
- Export 시 콜백 키 포함 확인

## ✅ Acceptance Criteria

- [ ] TextNode에 onEnter/onExit 핸들이 표시됨
- [ ] ChoiceNode에 onEnter/onExit 핸들이 표시됨
- [ ] 핸들 클릭/드래그로 이벤트 노드 연결 가능
- [ ] PropertyPanel에서 콜백 키 직접 입력 가능
- [ ] 연결 상태가 시각적으로 표시됨
- [ ] Export JSON에 onEnterCallbackKey/onExitCallbackKey 포함됨

## 🔗 관련 문서

- PRD: G-02 씬/이벤트 시스템
- TODO: G-02 씬/이벤트 시스템 완성
- 아키텍처: `docs/02-architecture/architecture.md`

## 📅 예상 작업 시간

**2-3일** (기존 onTrySkip 패턴 재사용 가능)

---

**우선순위**: 🔥 **높음** (G-02 완성의 마지막 단계)
**스토리 포인트**: 5


