# Script Weaver -> ZEP Quiz 4-Phase Execution Plan

작성일: 2026-04-27

## 전제

이 문서는 기존 Google Sheets 중심 대화 파이프라인을 `script-weaver` 서버 중심 파이프라인으로 줄이고, 이후 `zep-quiz-script`가 `script-weaver`의 최신 schema/event/branch 기능을 직접 사용할 수 있도록 확장하는 단계별 계획이다.

기본 방향은 다음과 같다.

- `script-weaver`가 대화 데이터의 source of truth가 된다.
- `script-weaver`는 먼저 현재 `zep-quiz-script` 런타임이 읽는 legacy JSON을 서버에서 제공한다.
- `zep-script-resources`는 서버에서 받은 JSON을 CDN용 데이터로 보관하는 thin mirror로 둔다.
- `zep-script-resources`에는 변환/검증/기획 도구 로직을 가능한 한 넣지 않는다.
- `zep-quiz-script`는 초기에 유지하고, 이후 런타임을 점진적으로 확장해 `script-weaver` 최신 schema를 직접 실행한다.
- LLM agent가 작업한다는 전제로, 구현 단위는 짧게 쪼개고 검증 시간을 구현보다 크게 잡는다.

## 목표 파이프라인

### 현재

```text
script-weaver data
  -> Google Sheets 수동 붙여넣기
  -> zep-script-resources/scripts/exportDialogueData.js
  -> res/dialogues/{templateKey}.json
  -> CDN
  -> zep-quiz-script DialogueLoader
```

### 1차 목표

```text
script-weaver server/source of truth
  -> zep-script-resources thin fetch/mirror
  -> CDN
  -> 기존 zep-quiz-script DialogueLoader
```

### 최종 목표

```text
script-weaver server/source of truth
  -> published artifacts: legacy JSON + v3 script-weaver JSON
  -> zep-quiz-script runtime adapter/executor
  -> event, branch, condition-router, end, richer input support
```

## 레포별 역할

### script-weaver

주 역할: 제작 도구, 데이터 저장소, publish 서버, export artifact 생성기.

필수 책임:

- project JSON 저장
- legacy zep-quiz JSON 생성
- 최신 v3 JSON 생성
- publish version 관리
- planner가 사용할 compatibility warning 제공
- resources repo가 받을 다운로드 엔드포인트 제공

### zep-script-resources

주 역할: CDN에 올릴 데이터 파일을 보관하는 mirror.

필수 책임:

- `script-weaver` 서버에서 published artifact 다운로드
- 받은 파일을 `res/dialogues/{templateKey}.json`에 저장
- 가능하면 서버가 제공한 checksum/manifest만 함께 저장
- Google Sheets 변환 로직은 legacy fallback으로 남기되 신규 기능을 추가하지 않음

하지 않을 일:

- graph schema 변환
- condition/event 해석
- callback registry 관리
- localization set 생성
- 복잡한 validation gate

### zep-quiz-script

주 역할: 런타임 실행기.

필수 책임:

- 기존 legacy JSON 실행 유지
- 이후 v3 schema를 load/normalize/execute할 수 있는 런타임 레이어 도입
- 이벤트, 분기, end, input metadata를 실제 위젯/게임 로직으로 연결

## Phase 1. Legacy Artifact Server MVP

목표: Google Sheets 수동 경로를 없애고, `script-weaver` 서버가 기존 zep-quiz 런타임용 JSON을 직접 제공하게 한다.

성공 기준:

- `script-weaver`에서 templateKey별 legacy JSON을 생성할 수 있다.
- `script-weaver` 서버가 `GET /api/zep-quiz/dialogues/{templateKey}.json`을 제공한다.
- `zep-script-resources`가 Google Sheets가 아니라 위 엔드포인트에서 JSON을 받아 `res/dialogues/{templateKey}.json`에 저장한다.
- `zep-quiz-script` 런타임은 수정 없이 기존 CDN JSON 계약으로 동작한다.

### script-weaver 작업

1. `exportToZepQuizLegacyJSON(nodes, localizationData, options)` 추가
   - 구현: 1h
   - 검증: 2h
   - 산출물: `{ content, metadata: { localizeKeys } }`
   - 검증 항목: text/choice/input fixture, localizeKeys 수집, unsupported node warning, 기존 sample JSON shape diff

2. legacy export unit fixture 추가
   - 구현: 0.5h
   - 검증: 1h
   - 산출물: 최소 3개 fixture
   - fixture: text-only, choice branch, input callback

3. 서버 최소 골격 추가
   - 구현: 1.5h
   - 검증: 2h
   - 권장 형태: `server/` 하위 Node API, 파일 기반 저장 또는 SQLite
   - MVP에서는 auth와 권한 모델을 넣지 않는다.

4. publish artifact 저장 API 추가
   - 구현: 1h
   - 검증: 2h
   - 예시 엔드포인트:
     - `POST /api/projects/{projectId}/publish`
     - `GET /api/zep-quiz/dialogues/{templateKey}.json`
     - `GET /api/zep-quiz/dialogues/{templateKey}/versions/{version}.json`
   - 검증 항목: 같은 templateKey 재발행, 이전 version 조회, 없는 templateKey 404

5. editor에서 server publish 호출 연결
   - 구현: 1h
   - 검증: 2h
   - UI는 작게 시작한다: `Publish for ZEP Quiz` 버튼과 결과 URL 표시
   - 기획자용 복잡한 release workflow는 Phase 4로 미룬다.

### zep-script-resources 작업

1. Google Sheets 대체 fetch script 추가
   - 구현: 0.5h
   - 검증: 1h
   - 예시: `scripts/syncDialogueFromScriptWeaver.js`
   - 입력: `SCRIPT_WEAVER_BASE_URL`, `templateKey`
   - 출력: `res/dialogues/{templateKey}.json`

2. 기존 Google Sheets script는 legacy로 표시
   - 구현: 0.25h
   - 검증: 0.5h
   - 변경은 주석/README 수준으로 제한한다.

3. mirror integrity check만 추가
   - 구현: 0.5h
   - 검증: 1h
   - 역할: 서버 응답이 JSON이고 `content`, `metadata.localizeKeys`가 있는지만 확인
   - 변환/보정은 하지 않는다.

### zep-quiz-script 작업

없음.

Phase 1에서는 기존 런타임을 유지하는 것이 핵심이다. 문제가 생기면 `script-weaver` exporter나 resources mirror에서 해결한다.

## Phase 2. Server Source of Truth Hardening

목표: `script-weaver` 서버를 실제 대화 저장소로 신뢰할 수 있게 만들고, resources repo를 단순 mirror로 안정화한다.

성공 기준:

- draft와 published version이 분리된다.
- published artifact는 재현 가능하고 rollback 가능하다.
- resources repo는 서버 manifest에 있는 artifact를 그대로 mirror한다.
- Google Sheets는 신규 기본 경로에서 빠진다.

### script-weaver 작업

1. project/version 저장 모델 정리
   - 구현: 1h
   - 검증: 2h
   - 최소 모델:
     - `projectId`
     - `templateKey`
     - `draftProjectJson`
     - `publishedVersions[]`
     - `legacyArtifact`
     - `v3Artifact`
     - `createdAt`, `publishedAt`

2. publish manifest 추가
   - 구현: 0.75h
   - 검증: 1.5h
   - 예시:
     - `templateKey`
     - `version`
     - `legacyUrl`
     - `v3Url`
     - `sha256`
     - `publishedAt`

3. compatibility report API 추가
   - 구현: 1h
   - 검증: 2h
   - 서버가 publish 전에 warning/error를 반환한다.
   - error: scene start 없음, legacy export 불가능한 필수 노드
   - warning: condition-router degrade, onShow 미지원, metadata 미사용

4. import existing legacy JSON
   - 구현: 1.5h
   - 검증: 3h
   - 기존 `res/dialogues/{templateKey}.json`을 `script-weaver` project로 가져오는 경로
   - 검증은 round-trip 중심: import -> export -> legacy shape 비교

5. planner handoff view 최소화
   - 구현: 1h
   - 검증: 2h
   - 화면에 필요한 것만 둔다:
     - templateKey
     - scene 목록
     - publish status
     - unsupported feature warnings
     - latest artifact URL

### zep-script-resources 작업

1. manifest 기반 sync
   - 구현: 0.75h
   - 검증: 1.5h
   - 서버 manifest를 읽고 artifact URL을 다운로드한다.
   - mirror repo는 manifest를 해석만 하고 변환하지 않는다.

2. batch sync
   - 구현: 0.5h
   - 검증: 1h
   - 여러 templateKey를 한 번에 받는다.
   - 입력 파일은 단순 목록으로 둔다.

3. CI smoke만 추가
   - 구현: 0.5h
   - 검증: 1h
   - 목적: committed JSON이 깨졌는지만 확인
   - schema 변환/복잡한 품질 검증은 서버 책임으로 남긴다.

### zep-quiz-script 작업

1. CDN base URL override 조사 및 최소화
   - 구현: 0.5h
   - 검증: 1h
   - dev/staging에서 resources/CDN 경로를 바꿔 검수할 수 있으면 충분하다.
   - 런타임 schema 변경은 아직 하지 않는다.

## Phase 3. zep-quiz-script Runtime Adapter Foundation

목표: 기존 API를 유지하면서, 내부 런타임을 `legacy`와 `script-weaver v3`를 모두 수용할 수 있는 구조로 바꾼다.

성공 기준:

- `showScript(player, templateKey, sceneKey, nodeKey?)` 외부 API는 유지된다.
- legacy JSON 실행 결과가 변경되지 않는다.
- loader/repository/runtime/executor/event dispatcher 경계가 생긴다.
- v3 schema를 아직 전면 실행하지 않아도, normalize reader를 붙일 자리가 생긴다.

### zep-quiz-script 작업

1. 현재 DialogueLoader fixture 고정
   - 구현: 0.5h
   - 검증: 1.5h
   - 기존 `{ content, metadata }` 샘플을 테스트 fixture로 고정한다.

2. `DialogueRepository` 도입
   - 구현: 1h
   - 검증: 2h
   - 책임:
     - template 저장
     - scene start node 결정
     - node lookup
   - 기존 `Dialogues[templateKey][sceneKey][nodeKey]` 직접 접근을 감싼다.

3. `DialogueRuntime` 도입
   - 구현: 1h
   - 검증: 2h
   - 책임:
     - player dialogue state
     - next/select/submit/skip 진행
     - hideWidget 조건

4. `EventDispatcher` 도입
   - 구현: 1h
   - 검증: 2h
   - 초기에는 기존 `DialogueCallback` 호출을 감싼다.
   - onEnter/onExit/onSelect/onSubmit/onSkip만 연결한다.

5. legacy behavior regression test
   - 구현: 1h
   - 검증: 3h
   - 검증 항목:
     - text next
     - choice select
     - input submit callback only
     - skip callback
     - missing node hide behavior

### script-weaver 작업

1. v3 artifact contract freeze
   - 구현: 0.5h
   - 검증: 1h
   - `version`, `scenes`, `nodes`, `localizationData`의 필수 필드를 문서화한다.

2. legacy/v3 dual publish
   - 구현: 1h
   - 검증: 2h
   - 같은 project version에서 legacy와 v3 artifact를 함께 생성한다.

### zep-script-resources 작업

1. v3 artifact mirror 여부만 결정
   - 구현: 0.25h
   - 검증: 0.5h
   - 권장: 당장은 legacy JSON만 CDN mirror한다.
   - v3는 zep-quiz-script canary가 준비된 뒤 mirror한다.

## Phase 4. Latest Script Weaver Schema Enablement

목표: `zep-quiz-script`가 `script-weaver` 최신 기능을 실제로 사용할 수 있게 한다. 단, 한 번에 모든 기능을 열지 않고 실제 기획 사용 가능성이 높은 기능부터 승격한다.

성공 기준:

- v3 `{ scenes, nodes }` artifact를 canary template에서 읽을 수 있다.
- event node와 condition-router가 런타임에서 실행된다.
- end node가 명시적으로 대화를 종료한다.
- input metadata 일부가 위젯에 반영된다.
- legacy artifact fallback은 유지된다.

### zep-quiz-script 작업

1. schema detection 추가
   - 구현: 0.75h
   - 검증: 1.5h
   - legacy: `{ content, metadata }`
   - v3: `{ version, scenes, nodes }` 또는 `{ scenes, nodes }`

2. v3 normalize reader 추가
   - 구현: 1.5h
   - 검증: 3h
   - scene `startNodeKey`를 우선 사용한다.
   - 기존 `showScript` API는 유지한다.

3. `NodeExecutor`에 `end` 지원
   - 구현: 0.5h
   - 검증: 1h
   - end node를 만나면 hideWidget한다.

4. event node 실행
   - 구현: 1h
   - 검증: 2h
   - event node는 callback 실행 후 다음 node로 이동한다.
   - callback 실패 시 대화가 멈추는지, fallback하는지 정책을 명시한다.

5. condition-router 실행
   - 구현: 1.5h
   - 검증: 3h
   - callback resolver가 반환한 branch로 이동한다.
   - fallback branch가 없을 때의 종료 정책을 테스트한다.

6. input metadata widget support
   - 구현: 1h
   - 검증: 2h
   - 우선순위:
     - placeholder
     - maxLength
     - pattern
   - input auto-next는 opt-in flag가 있을 때만 별도 검토한다.

7. canary template rollout
   - 구현: 1h
   - 검증: 4h
   - 하나의 낮은 위험도 template만 v3 artifact로 실행한다.
   - legacy artifact로 즉시 되돌릴 수 있어야 한다.

### script-weaver 작업

1. ZEP Quiz profile을 `Legacy`와 `V3 Canary`로 분리
   - 구현: 1h
   - 검증: 2h
   - planner가 어떤 기능이 실제 런타임에서 사용 가능한지 알 수 있어야 한다.

2. event/condition authoring guardrail
   - 구현: 1h
   - 검증: 2h
   - callback key 없는 condition, fallback 없는 router, 연결 안 된 event를 publish error로 둔다.

3. canary publish flag
   - 구현: 0.5h
   - 검증: 1h
   - 같은 templateKey에서 legacy stable과 v3 canary를 구분한다.

### zep-script-resources 작업

1. v3 canary artifact mirror
   - 구현: 0.5h
   - 검증: 1h
   - 서버가 준 v3 artifact를 별도 경로에 그대로 저장한다.
   - 예시: `res/dialogues-v3/{templateKey}.json`

2. rollback 문서화
   - 구현: 0.25h
   - 검증: 0.5h
   - resources repo는 절차만 남기고 로직은 늘리지 않는다.

## 권장 작업 순서

1. `script-weaver`: legacy exporter와 fixture부터 만든다.
2. `script-weaver`: server publish/read API를 붙인다.
3. `zep-script-resources`: thin fetch script로 Google Sheets 경로를 대체한다.
4. `script-weaver`: version/manifest/compatibility report를 붙여 source of truth를 강화한다.
5. `zep-quiz-script`: legacy behavior fixture를 만든 뒤 repository/runtime/dispatcher로 내부 구조를 나눈다.
6. `script-weaver`: legacy와 v3 dual publish를 고정한다.
7. `zep-quiz-script`: v3 normalize reader를 canary로 붙인다.
8. `zep-quiz-script`: event, condition-router, end, input metadata 순서로 최신 기능을 활성화한다.

## 시간 배분 원칙

LLM agent 작업 기준으로 각 PR/commit은 작게 유지한다.

- exporter 함수 하나: 구현 1h 이하, 검증 2h 이상
- 서버 endpoint 하나: 구현 1h 내외, 검증 2h 이상
- resources mirror script 하나: 구현 0.5h, 검증 1h 이상
- 런타임 refactor slice 하나: 구현 1h 내외, 검증 2~3h
- canary rollout: 구현 1h, 검증 4h 이상

검증에 더 많은 시간을 쓰는 이유는 이 작업의 실패 모드가 대부분 "코드는 동작하지만 데이터 계약이 조용히 어긋나는 문제"이기 때문이다. 특히 localizeKeys, nodeKey, scene start, callback key, branch fallback은 fixture와 round-trip test로 고정해야 한다.

## 우선순위에서 제외할 것

초기 2개 phase에서는 아래 작업을 하지 않는다.

- `zep-script-resources`에 복잡한 validator/transformer 추가
- Google Sheets 호환 CSV를 신규 기본 경로로 유지
- `zep-quiz-script`에서 v3 schema를 바로 실행
- 서버 auth/권한/리뷰 워크플로우 전체 구현
- 다중 환경 배포 UI
- 모든 script-weaver node type의 즉시 런타임 지원

이 항목들은 core path가 안정된 뒤 실제 사용 빈도를 보고 추가한다.

## 첫 5개 커밋 후보

1. `script-weaver`: `exportToZepQuizLegacyJSON()` + unit fixtures
2. `script-weaver`: minimal publish/read server API
3. `zep-script-resources`: `syncDialogueFromScriptWeaver` thin mirror script
4. `script-weaver`: publish manifest + compatibility report
5. `zep-quiz-script`: legacy dialogue runtime regression fixtures

이 5개가 끝나면 Google Sheets 없이도 기존 zep-quiz 런타임이 읽을 수 있는 대화 JSON을 만들고 CDN 데이터 레포에 반영하는 첫 경로가 열린다.
