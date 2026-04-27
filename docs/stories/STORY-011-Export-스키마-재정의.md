# STORY-011: 게임 런타임용 Export 형식 점검 및 재정의

**상태**: 📝 백로그

## 📋 개요

입력 노드, 이벤트 노드, 조건 노드, 씬 노드 등 v3.0 이후 도입된 요소를 반영한 Export 스키마를 재정의합니다. 기존 런타임/스크립트 시스템과 호환성을 검토하고, 마이그레이션 전략을 문서화합니다.

## 🎯 목표

- v3.0 노드 타입(입력/이벤트/조건/씬)을 포함한 Export 스키마 정의
- 기존 런타임과 호환성 유지 또는 마이그레이션 전략 수립
- JSON/CSV Export 품질 보증

## 📝 상세 요구사항

### 1. 현재 Export 형식 점검

현재 지원되는 Export 형식:
- **JSON (프로젝트 저장용)**: 에디터 상태 전체 저장
- **JSON (런타임용)**: 게임에서 로드 가능한 형식
- **CSV (번역용)**: 로컬라이징 키-값 쌍

### 2. v3.0 노드 타입 스키마

```typescript
// 런타임 Export 스키마 (안)
interface ExportedDialogue {
  version: "3.0";
  scenes: ExportedScene[];
  events: ExportedEvent[];
  nodes: ExportedNode[];
  localizations: Record<string, Record<string, string>>;
}

interface ExportedNode {
  key: string;
  type: "text" | "choice" | "input" | "condition-router";
  // 타입별 속성...
}

interface ExportedScene {
  key: string;
  startNodeKey: string;
  onEnter: string[];
  onExit: string[];
}

interface ExportedEvent {
  key: string;
  childNodeKey?: string;
}
```

### 3. 마이그레이션 전략

| 버전 | 변경 사항 | 호환성 |
|------|----------|--------|
| v1.0 → v2.0 | 씬/이벤트 분리 | 마이그레이션 필요 |
| v2.0 → v3.0 | 입력/조건 노드 추가 | 하위 호환 유지 |

### 4. LocalizationStore 데이터 손실 문제

- JSON 저장/불러오기 시 LocalizationStore 데이터 손실 의심됨
- Export 시 LocalizationStore 동기화 검증
- Import 시 LocalizationStore 복원 검증

## ✅ Acceptance Criteria

- [ ] v3.0 노드 타입(입력/이벤트/조건/씬)이 Export JSON에 포함된다.
- [ ] Export된 JSON을 Import했을 때 모든 데이터가 복원된다.
- [ ] LocalizationStore 데이터가 Export/Import 시 손실되지 않는다.
- [ ] CSV Export에 모든 로컬라이징 키가 포함된다.
- [ ] 마이그레이션 전략이 문서화된다.

## 🔗 관련 문서

- `docs/epics.md` – Epic 9: Export/Import 및 데이터 무결성
- `docs/stories/STORY-000-Export-JSON-구조-변경.md` – 기존 Export 구조
- `docs/archive/reference/memo.md` – JSON 저장 관련 메모

## 📅 예상 작업 시간

**3-5일**

---

**우선순위**: 🔥 **높음** (데이터 무결성)
**스토리 포인트**: 8

---

## 📋 Tasks

- [ ] 1. 현재 Export 형식 분석
  - [ ] JSON 런타임 형식 문서화
  - [ ] CSV 형식 문서화
  - [ ] 누락된 필드 식별
- [ ] 2. v3.0 스키마 설계
  - [ ] 입력 노드 스키마
  - [ ] 조건 라우터 노드 스키마
  - [ ] 씬/이벤트 노드 스키마
- [ ] 3. Export 로직 수정
  - [ ] JSON Export 업데이트
  - [ ] CSV Export 업데이트
- [ ] 4. Import 로직 수정
  - [ ] JSON Import 업데이트
  - [ ] LocalizationStore 복원 검증
- [ ] 5. 마이그레이션 도구 (필요시)
  - [ ] v2.0 → v3.0 변환 로직
  - [ ] 마이그레이션 가이드 문서화

---

**작성자**: BMad Master
**생성일**: 2025-01-16
