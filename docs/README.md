# ScriptWeaver - 문서 인덱스

> **최종 업데이트**: 2025-11-07
> **문서 버전**: 2.0

---

## 📚 문서 개요

이 폴더는 ScriptWeaver 프로젝트의 모든 문서를 BMad 방법론에 따라 구조화한 곳입니다.

---

## 🗂️ 문서 구조

```
docs/
├── 01-product/          # 제품 정의
├── 02-architecture/     # 아키텍처
├── 03-implementation/   # 구현
└── 04-reference/        # 참고자료
```

---

## 📋 문서 목록

### 01. 제품 정의 (Product)

#### [Product Brief](./01-product/product-brief.md) 🎯
- **목적**: 프로젝트 한 눈에 파악
- **대상**: 모든 팀원, 신규 참여자
- **내용**:
  - 프로젝트 비전
  - 핵심 가치 제안
  - 주요 페르소나
  - 현재 상태

#### [PRD (Product Requirements Document)](./01-product/prd.md) 📋
- **목적**: 제품 요구사항 상세 명세
- **대상**: 기획자, 개발자, QA
- **내용**:
  - MVP 기능 정의
  - 비기능 요구사항
  - Acceptance Criteria
  - 일정 및 마일스톤

---

### 02. 아키텍처 (Architecture)

#### [Architecture Document](./02-architecture/architecture.md) 🏗️
- **목적**: 시스템 구조 및 설계 결정 문서화
- **대상**: 개발자, 아키텍트
- **내용**:
  - 시스템 개요
  - 핵심 아키텍처 결정사항 (ADR)
  - 컴포넌트 구조
  - 데이터 흐름
  - 상태 관리

#### [Data Model](./02-architecture/data-model.md) 📊
- **목적**: 타입 정의 및 데이터 구조 문서화
- **대상**: 개발자
- **내용**:
  - TypeScript 타입 정의
  - Dialogue 시스템 (Text, Choice, Input)
  - SceneNode / EventNode (v2.0)
  - 사용 예시

#### [Technical Decisions Log](./02-architecture/technical-decisions.md) 💡
- **목적**: 기술 선택 이유 및 트레이드오프 기록
- **대상**: 개발자, 아키텍트
- **내용**:
  - 프레임워크 선택 (React, Vite, Zustand)
  - 아키텍처 패턴 (컨텐츠-키 분리 등)
  - 데이터 관리 (localStorage)
  - UI/UX 결정사항

---

### 03. 구현 (Implementation)

#### [Features List](./03-implementation/features.md) ✨
- **목적**: 구현된 기능 목록 및 상세
- **대상**: 모든 팀원
- **내용**:
  - 55개 기능 상세 명세
  - 기능 ID, 구분, 역할 설명
  - 위치 컴포넌트

#### [Task Log](./03-implementation/task-log.md) 📝
- **목적**: 완료된 작업 히스토리
- **대상**: 모든 팀원
- **내용**:
  - Phase별 완료 작업
  - 날짜별 개선사항
  - 버그 수정 기록

#### [TODO / Roadmap](./03-implementation/todo.md) 🎯
- **목적**: 진행 상황 및 향후 계획
- **대상**: 모든 팀원
- **내용**:
  - 현재 상태
  - 진행 중인 작업 (G-02)
  - 예정된 작업 (G-03, G-04)
  - Post-MVP 로드맵

---

### 04. 참고자료 (Reference)

#### [Memo](./04-reference/memo.md) 📌
- **목적**: 작업 메모 및 임시 아이디어
- **대상**: 개발자
- **내용**:
  - 수정사항 메모
  - 추후 개선 아이디어
  - 기술 부채 목록

---

## 🚀 빠른 시작 가이드

### 신규 참여자
1. [Product Brief](./01-product/product-brief.md) → 프로젝트 이해
2. [Architecture](./02-architecture/architecture.md) → 시스템 구조 파악
3. [TODO](./03-implementation/todo.md) → 현재 상태 확인

### 기획자
1. [PRD](./01-product/prd.md) → 요구사항 확인
2. [Features](./03-implementation/features.md) → 구현된 기능 파악

### 개발자
1. [Architecture](./02-architecture/architecture.md) → 시스템 설계 이해
2. [Data Model](./02-architecture/data-model.md) → 타입 정의 확인
3. [Technical Decisions](./02-architecture/technical-decisions.md) → 기술 선택 배경 이해
4. [TODO](./03-implementation/todo.md) → 작업 우선순위 파악

---

## 📖 문서 작성 가이드

### 문서 업데이트 원칙

1. **최신성 유지**
   - 주요 변경 시 관련 문서 즉시 업데이트
   - 각 문서 상단에 "최종 업데이트" 날짜 명시

2. **일관성**
   - 용어 통일 (예: "로컬라이징" vs "로컬라이제이션")
   - 마크다운 스타일 가이드 준수

3. **추적성**
   - 주요 결정사항은 Technical Decisions에 기록
   - 아키텍처 변경은 ADR 추가

4. **접근성**
   - 기술 용어 설명 추가
   - 다이어그램 활용 (Mermaid)
   - 예시 코드 제공

### 문서 간 링크 규칙

- 상대 경로 사용: `../01-product/prd.md`
- 섹션 링크: `./architecture.md#핵심-아키텍처-결정사항`
- 깨진 링크 정기 점검

---

## 🔄 문서 변경 이력

### v2.0 (2025-11-07)
- ✅ BMad 방법론 기반 구조 재구성
- ✅ Product Brief 추가
- ✅ Architecture Document 추가
- ✅ Technical Decisions Log 추가
- ✅ Data Model v2.0 업데이트 (SceneNode/EventNode)
- ✅ plan-*.md 아카이브 이동

### v1.0 (2025-10-07)
- PRD 작성
- Features List 작성
- Task Log 작성
- TODO 작성

---

## 📞 문의 및 기여

### 문서 관련 문의
- **담당자**: Paige (Technical Writer)
- **Slack**: #script-weaver-docs (예정)

### 문서 기여 방법
1. 오타/오류 발견 시 Issue 생성
2. 문서 개선 제안 시 PR 제출
3. 주요 변경은 팀 리뷰 필수

---

## 🔗 외부 참고 자료

### BMad 방법론
- [BMad Core Documentation](https://github.com/[organization]/bmad-core)
- [BMad Method Guide](https://github.com/[organization]/bmad-method)

### 기술 스택 공식 문서
- [React 18](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [React Flow](https://reactflow.dev/)
- [Zustand](https://zustand-demo.pmnd.rs/)
- [Vite](https://vitejs.dev/)
- [Tailwind CSS](https://tailwindcss.com/)

---

**문서 관리자**: BMad Team (Paige, Winston, John)
**최종 승인**: Choi (Project Owner)
