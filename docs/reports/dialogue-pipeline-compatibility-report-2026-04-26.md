# Dialogue Pipeline Compatibility Report

작성일: 2026-04-26

## 요약

`zep-quiz-script`의 현재 대화 런타임은 `https://cdn-static-script.zep.us/dialogues/{templateKey}.json`에서 템플릿별 JSON을 읽고, 로드된 데이터를 `Dialogues[templateKey][sceneKey][nodeKey]` 형태로 보관한 뒤 `DialogueWidgetManager.showScript(player, templateKey, sceneKey, nodeKey?)`로 재생한다.

`script-weaver`는 이미 프로젝트 JSON, Localization CSV, Dialogue CSV, Choices CSV, 게임용 JSON 복사 기능을 갖고 있다. 다만 `script-weaver`의 게임용 JSON은 `{ scenes, nodes }` 플랫 구조이고, `zep-quiz-script` 런타임은 `{ content: { [sceneKey]: { [nodeKey]: Dialogue } }, metadata: { localizeKeys } }` 구조를 기대한다. 따라서 기존 `zep-quiz-script` 호환성을 최소 비용으로 유지하려면 `script-weaver`에 "ZEP Quiz legacy JSON export"를 추가하는 편이 `zep-quiz-script` 런타임을 크게 바꾸는 것보다 낫다.

Google Sheets를 거치지 않고 JSON을 바로 출력하는 것은 가능하다. 현재 `script-weaver`에도 게임용 JSON 복사 기능이 있으나, zep-quiz용 래퍼와 레거시 중첩 구조가 빠져 있다. 서버와 DB를 붙여 대화 저장소/다운로드 엔드포인트를 제공하는 것도 구조상 가능하며, CDN 배포를 대체하거나 보완하는 API 레이어로 설계할 수 있다.

## 조사 범위

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL`
- `~/Projects/2-work-lab/script-weaver`
- `~/Projects/1-work/zep-script-resources`

참고: 사용자가 언급한 `~/Projects/1-work/zep-script-resource` 단수 경로는 없었고, 실제 관련 레포는 `zep-script-resources`였다. 이 레포는 조사 시점에 `origin/main`보다 6커밋 뒤에 있었다.

## 현재 zep-quiz-script 대화 흐름

### 데이터 소스

대화 데이터는 `DialogueLoader`가 CDN에서 `{templateKey}.json`으로 가져온다. CDN base URL은 `https://cdn-static-script.zep.us/dialogues`이고, fetch URL은 `${CDN_BASE_URL}/${templateKey}.json`이다.

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueLoader.ts:26`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueLoader.ts:111`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueLoader.ts:125`

로드된 JSON은 아래 타입을 기대한다.

```ts
type TemplateDialogueData = {
  content: {
    [sceneKey: string]: {
      [nodeKey: string]: any;
    };
  };
  metadata: { localizeKeys: string[] };
};
```

로드 성공 시 `Dialogues[templateKey] = dialogueData.content`로 저장하고, `metadata.localizeKeys`를 `DialogueWidgetManager.initLocalizer()`에 넘긴다.

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueLoader.ts:12`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueLoader.ts:155`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueLoader.ts:157`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueLoader.ts:159`

### 프리로드와 실행

템플릿 설정에 `hasDialogues`가 있으면 게임 생성 시 `requiredLocationName`을 templateKey로 사용해 미리 로드한다.

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/games/GameBase.ts:57`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/games/GameBase.ts:59`

실제 표시 호출은 템플릿 코드에서 한다. 예를 들어 `WayOfHarvestTemplate`은 오브젝트 키에 따라 `farmer_start`, `farmer_end` sceneKey를 넘긴다.

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/games/original/templates/sequencing/wayOfHarvest/WayOfHarvestTemplate.ts:89`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/games/original/templates/sequencing/wayOfHarvest/WayOfHarvestTemplate.ts:94`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/games/original/templates/sequencing/wayOfHarvest/WayOfHarvestTemplate.ts:97`

입력/선택 콜백은 `DialogueCallback` 레지스트리에 템플릿 코드가 직접 등록한다. `BlindTemplate`은 `onSubmitPassword1`, `onSubmitPassword2`에서 입력값을 검사한 뒤 다른 nodeKey로 이동시킨다.

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/games/original/templates/freestyle/blind/BlindTemplate.ts:71`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/games/original/templates/freestyle/blind/BlindTemplate.ts:73`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/games/original/templates/freestyle/blind/BlindTemplate.ts:93`

### 런타임 스키마

`Dialogues.ts`의 현재 런타임 스키마는 다음과 같다.

- `Dialogues`: `{ [templateKey]: { [sceneKey]: { [nodeKey]: Dialogue } } }`
- `BaseDialogue`: `type`, `speakerKey`, `textKey`, `characterImages`, `onEnterCallbackKey`, `onExitCallbackKey`, `onSkipCallbackKey`, `isSkippable`
- `TextDialogue`: `nextNodeKey`, `speed`
- `ChoiceDialogue`: `choices`, `speed`, `shuffle`
- `Choice`: `textKey`, `nextNodeKey`, `onSelectCallbackKey`, `params`
- `InputDialogue`: `onSubmitCallbackKey`

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/Dialogues.ts:48`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/Dialogues.ts:58`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/Dialogues.ts:76`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/Dialogues.ts:83`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/Dialogues.ts:91`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/Dialogues.ts:117`

`DialogueWidgetManager`는 `Dialogues[templateKey][sceneKey][nodeKey]`에서 노드를 읽고, nodeKey가 생략되면 해당 scene 객체의 첫 번째 key를 시작 노드로 사용한다.

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueManager.ts:84`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueManager.ts:98`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueManager.ts:102`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueManager.ts:140`

대화 진행은 위젯 메시지로 돌아온다.

- `next`: text 노드의 `onExitCallbackKey` 실행 후 `nextNodeKey`로 이동
- `selectOption`: choice의 `onSelectCallbackKey`와 `params` 실행 후 `nextNodeKey`로 이동
- `submit`: input의 `onSubmitCallbackKey` 실행. 현재 다음 노드 이동은 주석 처리되어 있어 콜백 안에서 직접 `showScript()`를 호출하는 방식이다.
- `requestSkip`: `isSkippable !== false`일 때 닫고, `onSkipCallbackKey`가 있으면 실행

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueManager.ts:176`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueManager.ts:202`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueManager.ts:236`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/libs/dialogue/DialogueManager.ts:254`

위젯은 `text`, `choice`, `input`만 렌더링한다. 표시 텍스트는 `speakerKey`, `textKey`, choice의 `textKey`를 localizeContainer에서 찾는다.

근거:

- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/widgets/src/common/dialogue/main.ts:8`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/widgets/src/common/dialogue/main.ts:26`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/widgets/src/common/dialogue/main.ts:249`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/widgets/src/common/dialogue/main.ts:298`
- `~/Projects/1-work/zep-quiz-script/ZEP_QUIZ_ORIGINAL/widgets/src/common/dialogue/main.ts:336`

## Google Sheets -> JSON 생성 로직

`zep-script-resources`의 `scripts/exportDialogueData.js`가 Google Sheets API로 두 개 시트를 읽는다.

- `dialogues`
- `choices`

근거:

- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:5`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:6`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:7`

`choices` 시트의 필수 헤더:

- `templateKey`
- `sceneKey`
- `choiceKey`
- `textKey`
- `nextNodeKey`
- `onSelectCallback`
- `params`

`params`는 JSON.parse 후 배열일 때만 반영된다.

근거:

- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:12`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:44`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:50`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:94`

`dialogues` 시트의 필수 헤더:

- `templateKey`
- `sceneKey`
- `nodeKey`
- `type`
- `speakerKey`
- `textKey`
- `nextNodeKey`
- `characterImages-left-imageUrl`
- `characterImages-right-imageUrl`
- `choices`
- `onEnterCallback`
- `onExitCallback`
- `isSkippable`
- `onSubmitCallback`

근거:

- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:133`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:148`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:206`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:223`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:248`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:262`

최종 산출물은 templateKey별 파일이며, `templateKey`는 파일명으로 빠지고 파일 내부는 `{ content, metadata }`가 된다.

```json
{
  "content": {
    "{sceneKey}": {
      "{nodeKey}": {
        "type": "text",
        "speakerKey": "...",
        "textKey": "...",
        "nextNodeKey": "..."
      }
    }
  },
  "metadata": {
    "localizeKeys": ["..."]
  }
}
```

근거:

- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:332`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:342`
- `~/Projects/1-work/zep-script-resources/scripts/exportDialogueData.js:349`

## 현재 script-weaver 기능과 export 포맷

### 기능

현재 `script-weaver`의 타입 모델은 대화 노드 외에 scene, event, condition-router, end 노드를 가진다.

근거:

- `src/types/dialogue.ts:18`
- `src/types/dialogue.ts:31`
- `src/types/dialogue.ts:37`
- `src/types/dialogue.ts:83`
- `src/types/dialogue.ts:97`
- `src/types/dialogue.ts:104`
- `src/types/dialogue.ts:117`
- `src/types/dialogue.ts:130`

주요 에디터 기능:

- 텍스트/선택지/입력 대화 노드
- scene 시작점
- event node와 onEnter/onExit/onTrySkip/onShow 계산
- condition-router 분기
- end node
- speed
- dialogue metadata
- localization store
- callback key 관리

### 프로젝트 JSON

`exportToJSONV3()`는 에디터 상태를 그대로 저장하는 프로젝트 JSON이다.

```ts
{
  version: "3.0.0",
  templateName,
  nodes,
  localizationData,
  metadata: {
    exportedAt,
    totalNodes,
    totalKeys
  }
}
```

근거:

- `src/utils/importExport.ts:87`
- `src/utils/importExport.ts:113`
- `src/store/domains/projectDomain.ts:197`
- `src/store/domains/projectDomain.ts:204`

### 게임용 JSON

`exportToGameJSON()`은 `{ scenes, nodes }` 구조를 만든다.

```ts
{
  scenes: {
    [sceneKey]: { startNodeKey }
  },
  nodes: {
    [nodeKey]: GameDialogue
  }
}
```

`GameDialogue`는 zep-quiz 런타임과 일부 같은 필드(`type`, `speakerKey`, `textKey`, `characterImages`, `nextNodeKey`, `choices`, `onEnterCallbackKey`, `onExitCallbackKey`, `isSkippable`, `speed`, `shuffle`)를 가진다. 동시에 zep-quiz가 현재 모르는 필드(`condition-router`, `end`, `placeholder`, `maxLength`, `pattern`, `metadata`, condition fields)도 포함할 수 있다.

근거:

- `src/utils/importExport.ts:28`
- `src/utils/importExport.ts:71`
- `src/utils/importExport.ts:320`
- `src/utils/importExport.ts:342`
- `src/utils/importExport.ts:428`
- `src/utils/importExport.ts:531`
- `src/utils/importExport.ts:646`
- `src/utils/importExport.ts:704`

현재 이 게임용 JSON은 로컬라이징 도구에서 클립보드 복사로만 노출된다.

근거:

- `src/components/LocalizationTools.tsx:73`
- `src/components/LocalizationTools.tsx:77`
- `src/components/LocalizationTools.tsx:79`

### CSV

CSV export는 현재 세 갈래다.

1. `Localization CSV`: `key,ko`
2. `Dialogue CSV`: `nodeKey,textKey,speakerKey,speakerText,contentText,type,choices_textKeys,choices_texts,choices_nextKeys`
3. `Choices CSV`: `nodeKey\tchoiceKey\ttextKey\tnextNodeKey\tonSelectCallback\tparams`

근거:

- `src/utils/importExport.ts:816`
- `src/utils/importExport.ts:874`
- `src/utils/importExport.ts:1002`
- `src/components/LocalizationTools.tsx:33`
- `src/components/LocalizationTools.tsx:42`
- `src/components/LocalizationTools.tsx:52`
- `src/components/LocalizationTools.tsx:91`

주의할 점: `projectDomain.exportToCSV()`는 v3 nodes가 아니라 deprecated `exportToCSV()`에 `state.templateData`를 넘기고 있다. v3 기본 상태에서 `templateData`가 비어 있으면 Dialogue CSV가 비거나 오래된 구조 기반으로 나올 수 있다. v3용 `exportToCSVV3()`가 이미 있으므로 `projectDomain.exportToCSV()`는 이 함수로 바꾸는 것이 맞다.

근거:

- `src/store/domains/projectDomain.ts:3`
- `src/store/domains/projectDomain.ts:207`
- `src/store/domains/projectDomain.ts:211`
- `src/utils/importExport.ts:816`
- `src/utils/importExport.ts:896`

## 호환성 차이

| 항목 | zep-quiz-script 현재 기대값 | script-weaver 현재 출력 |
| --- | --- | --- |
| 파일 루트 | `{ content, metadata }` | 게임용 JSON은 `{ scenes, nodes }`, 프로젝트 JSON은 `{ version, templateName, nodes, localizationData, metadata }` |
| scene 구조 | `content[sceneKey][nodeKey]` | `scenes[sceneKey].startNodeKey`, `nodes[nodeKey]` |
| 시작 노드 | scene 객체의 첫 번째 key 또는 명시 nodeKey | `scenes[sceneKey].startNodeKey` |
| templateKey | 파일명/URL path와 런타임 인자로 사용 | `templateName`만 있고 export 파일명과 직접 결합 안 됨 |
| localizeKeys | `metadata.localizeKeys` 필수에 가까움 | 게임용 JSON에 없음. 프로젝트 JSON에는 `localizationData` 전체 포함 |
| text/choice/input | 대체로 호환 가능 | 대체로 생성 가능 |
| input 다음 이동 | `onSubmitCallbackKey` 콜백 내부에서 직접 이동 | `nextTarget`을 `nextNodeKey` 또는 `onSubmitCallbackKey`로 변환하려 하나 zep runtime은 input `nextNodeKey`를 진행하지 않음 |
| condition-router | 없음 | 있음 |
| end | 없음 | 있음 |
| onShow | 없음 | 있음 |
| metadata | 없음 | 있음 |
| placeholder/maxLength/pattern | 위젯 런타임 타입에 없음 | export 가능 |

## 연구 질문별 결론

### 1. zep-quiz-script에서 새로운 script-weaver 지원 기능을 쓰려면 필요한 수정

큰 방향은 두 가지다.

첫째, zep-quiz 런타임이 `{ scenes, nodes }` 구조를 직접 읽도록 확장한다. 이 경우 `DialogueLoader`는 `{ content, metadata }`와 `{ scenes, nodes }`를 모두 감지해야 한다. `DialogueWidgetManager`는 `Dialogues[templateKey][sceneKey][nodeKey]` 접근 대신 템플릿 단위 저장소를 `{ scenes, nodes }`로 관리하고, scene 시작은 `scenes[sceneKey].startNodeKey`를 사용해야 한다. 현재 `showScript(player, templateKey, sceneKey, nodeKey?)` API는 유지할 수 있다.

둘째, 새 노드 타입을 실행할 런타임 규칙이 필요하다.

- `condition-router`: 조건 평가 콜백 또는 resolver 인터페이스가 필요하다. 현재 script-weaver export는 condition별 `description`, `nextNodeKey`, `callbackKey`를 낼 수 있으나, zep-quiz에는 이를 해석하는 manager 로직이 없다.
- `end`: `handleNextNodeRequest()`가 end 노드를 만나면 hideWidget하도록 처리하면 된다.
- `onShow`: 위젯에 보내기 전 또는 보낸 직후 callback을 실행하는 새 훅이 필요하다.
- `onTrySkip`: 현재 zep-quiz에는 `onSkipCallbackKey`가 있으므로 script-weaver의 `onTrySkipTarget`을 `onSkipCallbackKey`로 낮춰 내보내거나 런타임에 target 해석을 추가해야 한다.
- `input nextTarget`: 현재 submit 후 `handleNextNodeRequest()`가 주석 처리되어 있어, input 노드에서 `nextNodeKey` 기반 진행을 지원하려면 submit case를 수정해야 한다.
- `placeholder/maxLength/pattern`: 위젯 타입과 DOM input 속성에 반영해야 한다.
- `metadata`: 카메라/감정/sfx 같은 런타임 cue를 실행할 dispatcher가 필요하다.

이 접근은 장기적으로 좋지만 수정 범위가 `DialogueLoader`, `Dialogues` 타입, `DialogueWidgetManager`, 위젯, 각 템플릿 callback 정책까지 넓다.

### 2. script-weaver를 조금 수정해 기존 zep-quiz-script 호환성 문제를 최소화하는 방법

가장 작은 수정은 `script-weaver`에 zep-quiz 전용 exporter를 추가하는 것이다.

권장 산출물:

```json
{
  "content": {
    "{sceneKey}": {
      "{nodeKey}": {
        "type": "text",
        "speakerKey": "...",
        "textKey": "...",
        "characterImages": {
          "right": { "imageUrl": "..." }
        },
        "nextNodeKey": "...",
        "onEnterCallbackKey": "...",
        "onExitCallbackKey": "...",
        "isSkippable": false
      }
    }
  },
  "metadata": {
    "localizeKeys": ["..."]
  }
}
```

구현 메모:

- scene node의 `scene.key`를 기존 `sceneKey`로 사용한다.
- scene의 `startNodeKey`부터 graph traversal해서 해당 scene의 `content[sceneKey]`에 노드를 넣는다.
- nodeKey는 기존 zep 데이터와 사람이 읽기 쉬운 scene prefix ID를 쓰는 것이 좋다. 이미 `exportToGameJSON()`은 scene별 순번 ID를 만들고 있으므로 그 변환 로직을 재사용할 수 있다.
- `speakerKeyRef -> speakerKey`, `textKeyRef -> textKey`, choice `textKeyRef -> textKey`로 낮춘다.
- `localizationData`에서 speaker/text/choice key를 모아 `metadata.localizeKeys`를 만든다.
- `end`는 export에서 제거하거나, end로 향하는 nextNodeKey를 생략해 기존 manager가 hideWidget하도록 만든다.
- `condition-router`, `onShow`, `metadata`, `placeholder`, `maxLength`, `pattern`은 레거시 exporter에서 warning으로 남기고 제외한다. 기존 zep-quiz 호환성을 우선하면 런타임 미지원 필드를 무리하게 넣지 않는 편이 안전하다.
- `onTrySkipTarget`은 target이 event이고 단일 콜백이면 `onSkipCallbackKey`로 낮출 수 있다.
- `exportToCSV()` 버그성 연결을 `exportToCSVV3()`로 바꾼다. 다만 Google Sheets 호환용 CSV는 별도 `templateKey,sceneKey,...` 헤더가 필요하므로 일반 CSV와 분리한다.
- `Choices CSV`는 현재 탭 구분 TSV이고 `templateKey`, `sceneKey`가 없어 `zep-script-resources`의 `choices` 시트와 바로 호환되지 않는다. Google Sheet용 export를 유지하려면 기존 시트 헤더와 정확히 맞춘 별도 export가 필요하다.

이 방식이면 `zep-quiz-script`는 JSON 파일을 기존 CDN 경로에 올리기만 하면 되고, 런타임 수정 없이 기존 `DialogueLoader`가 읽을 수 있다.

### 3. script-weaver에서 Google Sheets 없이 JSON data를 바로 출력할 수 있는지

가능하다. 사실 `script-weaver`는 이미 게임용 JSON 문자열을 만들고 클립보드로 복사한다. 부족한 것은 zep-quiz가 기대하는 `{ content, metadata }` wrapper와 nested scene schema다.

권장 단계:

1. `exportToZepQuizJSON(nodes, localizationData, options)` 추가
2. `LocalizationTools` 또는 상단 export 메뉴에 `ZEP Quiz JSON 복사/다운로드` 버튼 추가
3. optional: `templateKey`를 입력/설정하게 하고 기본 파일명 `{templateKey}.json` 사용
4. export validator 추가
   - scene start node 존재 여부
   - 지원하지 않는 node type 감지
   - callback key 누락 여부
   - localizeKeys 수집 결과 확인
5. Google Sheets용 CSV가 계속 필요하면 `exportToZepQuizSheetsCSV()`를 별도 유지

이렇게 하면 현재 `zep-script-resources`의 `exportDialogueData.js`를 우회할 수 있다. 단, 기존 운영 배포가 CDN 업로드까지 포함한다면 JSON 파일 업로드 단계는 별도로 남는다.

### 4. 서버와 DB를 갖춘 대화 저장소/다운로드 엔드포인트 가능성

가능하다. 현재 구조와 가장 잘 맞는 서버 모델은 "templateKey별 버전 있는 dialogue artifact 저장소"다.

권장 데이터 모델:

- `dialogue_projects`
  - `id`
  - `template_key`
  - `title`
  - `current_version_id`
  - `created_by`
  - `created_at`
  - `updated_at`
- `dialogue_versions`
  - `id`
  - `project_id`
  - `version`
  - `project_json`
  - `zep_quiz_json`
  - `game_json`
  - `localization_data`
  - `validation_status`
  - `created_by`
  - `created_at`
- `dialogue_assets`
  - `id`
  - `project_id`
  - `type`
  - `url`
  - `metadata`

권장 엔드포인트:

- `GET /dialogues/{templateKey}.json`: zep-quiz 런타임 호환 JSON 반환
- `GET /dialogues/{templateKey}/versions/{version}.json`: 특정 버전 반환
- `POST /api/dialogue-projects`: 프로젝트 생성
- `PUT /api/dialogue-projects/{id}`: draft 저장
- `POST /api/dialogue-projects/{id}/publish`: 검증 후 version 생성
- `GET /api/dialogue-projects/{id}/exports/zep-quiz`: zep-quiz JSON 다운로드
- `GET /api/dialogue-projects/{id}/exports/game`: script-weaver game JSON 다운로드

운영 관점에서 중요한 결정:

- 런타임 `DialogueLoader`가 CDN을 계속 볼지, API를 직접 볼지 결정해야 한다.
- 게임 중 HTTP 지연/실패가 UX에 영향을 주므로 CDN 또는 edge cache를 유지하는 편이 안전하다.
- DB는 source of truth, CDN/API artifact는 publish 결과물로 분리하는 모델이 가장 안전하다.
- `metadata.localizeKeys`는 localizer 초기화에 쓰이므로 서버 publish 단계에서 반드시 생성/검증해야 한다.

## 권장 구현 순서

1. `script-weaver`에 `exportToZepQuizJSON()` 추가
2. `projectDomain.exportToCSV()`가 `exportToCSVV3()`를 쓰도록 수정
3. `ZEP Quiz JSON 복사/다운로드` UI 추가
4. zep-quiz legacy JSON fixture를 만들고 기존 `zep-script-resources/res/dialogues/*.json` 샘플과 schema 비교 테스트 추가
5. `condition-router`, `end`, `onShow`, `onTrySkip`, `input nextTarget`의 레거시 export degradation rule 문서화
6. 필요할 때만 zep-quiz 런타임을 `{ scenes, nodes }` 신규 스키마로 확장
7. 서버/DB화는 exporter가 안정된 뒤 publish/versioning 레이어로 분리해 진행

## 결론

단기 목표가 기존 `zep-quiz-script`와의 호환성이라면 `zep-quiz-script`를 새 스키마에 맞춰 크게 바꾸기보다 `script-weaver`에서 기존 CDN JSON 구조를 직접 출력하는 것이 가장 작고 안전하다. 장기적으로는 `script-weaver`의 `{ scenes, nodes }`가 더 명확한 구조이므로, zep-quiz 런타임이 legacy와 v3 game JSON을 모두 읽는 전환기를 두고 마이그레이션하는 전략이 적절하다.

