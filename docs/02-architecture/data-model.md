# 대화 시스템 타입 정의 문서 (TypeScript)

> **최종 업데이트**: 2025-11-07
> **버전**: 2.0 (SceneNode/EventNode 시스템 추가)

## 1. 열거형 `DialogueSpeed`

| 값        | 설명            |
| -------- | ------------- |
| `SLOW`   | 느린 속도로 글자를 출력 |
| `NORMAL` | 기본 속도         |
| `FAST`   | 빠른 속도         |

> 출력 속도를 선택지·텍스트·입력 노드에서 **선택적**으로 지정할 수 있습니다.

---

## 2. 공통 구조 `BaseDialogue`

| 필드                   | 타입                              | 필수 | 설명                              |
| -------------------- | ------------------------------- | -- | ------------------------------- |
| `type`               | `"text" \| "choice" \| "input"` | ✅  | 노드 종류 식별자 (Discriminated Union) |
| `speakerKey`         | `string`                        | –  | 발화 캐릭터의 로컬라이징 키                 |
| `textKey`            | `string`                        | –  | 화면에 표시할 텍스트의 로컬라이징 키            |
| `onEnterCallbackKey` | `string`                        | –  | 노드 진입 시 호출할 콜백 식별자 (Export 시 자동 계산) |
| `onExitCallbackKey`  | `string`                        | –  | 노드 종료 시 호출할 콜백 식별자 (Export 시 자동 계산) |
| `isSkippable`        | `boolean`                       | –  | 플레이어가 스킵(자동 진행) 가능 여부           |
| `onShowEventKey`     | `string`                        | –  | (v2.0) 대화 표시와 동시에 실행할 이벤트 키     |
| `onTrySkipEventKey`  | `string`                        | –  | (v2.0) 스킵 시도 시 실행할 이벤트 키         |

> **모든** 대화 노드는 `BaseDialogue` 속성을 공유합니다.
>
> **v2.0 추가 필드**:
> - `onShowEventKey`: 대화가 화면에 표시될 때 동시에 실행되는 이벤트 (예: 효과음 재생)
> - `onTrySkipEventKey`: 플레이어가 대화를 스킵하려고 할 때 실행되는 이벤트 (예: 스킵 불가 알림)

---

## 3. 노드별 세부 타입

### 3-1. `TextDialogue`

```ts
export interface TextDialogue extends BaseDialogue {
  type: "text";
  nextNodeKey?: string;
  speed?: DialogueSpeed;
}
```

* **용도**: 텍스트 한 줄(또는 여러 줄)을 보여준 뒤 자동으로 다음 노드로 넘어감.
* **주요 필드**

  * `nextNodeKey` – 이어질 노드의 키. 없으면 대화 종료 또는 외부에서 제어.
  * `speed` – 글자 출력 속도(선택).

---

### 3-2. `ChoiceDialogue`

```ts
export interface ChoiceDialogue extends BaseDialogue {
  type: "choice";
  choices: {
    [choiceKey: string]: {
      textKey: string;
      nextNodeKey: string;
      onSelectedCallbackKey?: string;
    };
  };
  speed?: DialogueSpeed;
  shuffle?: boolean;
}
```

* **용도**: 여러 선택지를 제시하고, 선택 결과에 따라 분기.
* **주요 필드**

  * `choices` – 선택지 집합.

    * `textKey` - 선택지에 표시될 문장.
    * `nextNodeKey` - 해당 선택 시 이동할 노드.
    * `onSelectedCallbackKey` - 선택 직후 실행할 콜백.
  * `shuffle` – `true`일 경우 선택지 순서를 무작위로 섞어 표시.
  * `speed` – (선택) 본문 텍스트 출력 속도.

---

### 3-3. `InputDialogue`

```ts
export interface InputDialogue extends BaseDialogue {
  type: "input";
  onSuccessCallbackKey?: string;
  onFailedCallbackKey?: string;
  inputResultActions?: {
    onSuccess: DialogueAction;
    onFailed: DialogueAction;
  };
}
```

* **용도**: 플레이어 텍스트 입력, 퍼즐 답안 입력 등 **정답/오답**을 판별해야 할 때 사용.
* **주요 필드**

  * `onSuccessCallbackKey`, `onFailedCallbackKey`
    입력 결과에 따라 호출할 콜백.
  * `inputResultActions`

    * `onSuccess` – 성공 시 다음 노드·추가 콜백.
    * `onFailed`  – 실패 시 다음 노드·추가 콜백.

> **참고**: InputDialogue는 타입 정의만 존재하며, 에디터에서 노드 생성 UI는 아직 미구현 상태입니다 (G-04 예정).

---

### 3-4. `SceneNode` (v2.0 추가)

```ts
export interface SceneNode {
  type: "scene";
  sceneKey: string;          // 씬 식별자
  sceneName?: string;        // 씬 표시 이름 (로컬라이징 키 또는 직접 텍스트)
  startNodeKey?: string;     // 씬의 시작 대화 노드
  position: { x: number; y: number };  // 캔버스 좌표
}
```

* **용도**: 대화 노드들을 논리적 단위(씬)로 그룹화하는 컨테이너 노드.
* **주요 필드**
  * `sceneKey` – 씬의 고유 식별자
  * `startNodeKey` – 씬 시작 시 재생할 첫 대화 노드의 키
  * `position` – 캔버스에서의 시각적 위치

* **동작**:
  * 씬 노드의 출력 핸들을 대화 노드에 연결하면 해당 대화 노드가 씬으로 마이그레이션됨
  * 연결된 대화 노드는 자동으로 `startNodeKey`로 설정됨
  * 단일 캔버스에서 여러 씬을 동시에 시각화 가능

---

### 3-5. `EventNode` (v2.0 추가)

```ts
export interface EventNode {
  type: "event";
  eventKey: string;          // 이벤트/콜백 식별자
  position: { x: number; y: number };  // 캔버스 좌표
}
```

* **용도**: 게임 로직(효과음, 카메라 이동, 오브젝트 설치 등)을 대화 흐름에 삽입하는 독립 노드.
* **주요 필드**
  * `eventKey` – 게임 엔진에서 실행할 콜백의 키값

* **연결 패턴**:
  1. **이벤트 → 대화**: 이벤트 노드가 다음 대화의 `onEnter`로 작동
  2. **대화 → 이벤트 (자식 없음)**: 이벤트 노드가 이전 대화의 `onExit`로 작동
  3. **선택지 → 이벤트**: 선택지의 `onSelectedCallbackKey`로 설정

* **연결 제약사항** ⚠️:
  * **이벤트 노드끼리는 연결 불가**: 이벤트 노드는 대화 노드에만 연결 가능
  * **단일 자식만 허용**: 하나의 이벤트 노드는 최대 하나의 자식 대화 노드만 가질 수 있음 (`childNodeKey`)
  * **다중 부모 허용**: 여러 대화 노드에서 같은 이벤트 노드를 참조 가능 (재사용)

* **onEnter/onExit 계산 규칙**:
  * **onEnter**: 대화 노드 앞에 이벤트 노드가 직접 연결되어 있으면, 그 이벤트가 해당 대화의 onEnter
    * 예: `이벤트A - 대사1` → 이벤트A는 대사1의 onEnter
  * **onExit**: 대화 흐름이 끝나고 마지막에 이벤트 노드가 있고, 그 이벤트에 자식이 없으면, 그 이벤트가 마지막 대사의 onExit
    * 예: `대사2 - 이벤트B (종료, 자식 없음)` → 이벤트B는 대사2의 onExit
  * **계산 시점**: Export 시점에만 계산 (에디터 state에는 저장하지 않음)

* **특징**:
  * 시각적으로 무채색 계열 박스로 표현
  * 이벤트 키는 수동 입력 우선, 없으면 자동 생성 (씬 키 + 순번 기반)

---

## 4. 액션 타입 `DialogueAction`

```ts
export interface DialogueAction {
  nextNodeKey?: string;
  callbackKey?: string;
}
```

* **nextNodeKey** – 분기 후 이동할 노드.
* **callbackKey** – 분기 직후 수행할 별도 로직.

---

## 5. 상위 집합 타입들

```ts
export type Dialogue = TextDialogue | ChoiceDialogue | InputDialogue;
```

* **Dialogue** – 3가지 대화 노드 타입으로만 구성되는 합집합(Discriminated Union).

```ts
export type EditorNode = Dialogue | SceneNode | EventNode;
```

* **EditorNode** (v2.0) – 에디터에서 다룰 수 있는 모든 노드 타입의 합집합.
  * 대화 노드: TextDialogue, ChoiceDialogue, InputDialogue
  * 씬 노드: SceneNode
  * 이벤트 노드: EventNode

```ts
type Scene = {
  [nodeKey: string]: Dialogue;
};
```

* **Scene** – 하나의 씬(또는 대화 트리).
  *key*는 노드 식별자이며 값은 `Dialogue`.

```ts
type TemplateDialogues = {
  [sceneKey: string]: Scene;
};
```

* **TemplateDialogues** – 다수의 **씬**을 묶은 템플릿.
  각각의 *sceneKey*는 특정 스토리 파트, 챕터 등을 의미.

> **v2.0 변경사항**:
> - 에디터에서는 단일 캔버스에서 모든 씬의 노드를 동시에 시각화
> - SceneNode를 통해 대화 노드들을 논리적으로 그룹화
> - EventNode를 통해 게임 로직을 대화 흐름에 삽입

---

## 6. 사용 예시 스케치

### 기본 대화 시나리오

```ts
const introScene: Scene = {
  start: {
    type: "text",
    speakerKey: "hero",
    textKey: "intro.line1",
    nextNodeKey: "askName",
    speed: DialogueSpeed.NORMAL,
  },
  askName: {
    type: "input",
    speakerKey: "hero",
    textKey: "intro.askName",
    inputResultActions: {
      onSuccess: { nextNodeKey: "greet" },
      onFailed:  { nextNodeKey: "nameRetry" },
    },
  },
  // ...
};
```

### v2.0 씬/이벤트 시스템 예시

```ts
// 씬 노드 정의
const shopScene: SceneNode = {
  type: "scene",
  sceneKey: "shop_scene_01",
  sceneName: "상점 입장",
  startNodeKey: "shop_greeting",
  position: { x: 100, y: 100 }
};

// 이벤트 노드를 포함한 대화 흐름
const shopDialogue: Scene = {
  shop_greeting: {
    type: "text",
    speakerKey: "npc_merchant",
    textKey: "shop.greeting",
    nextNodeKey: "play_bell_sound",  // 다음은 이벤트 노드
    onShowEventKey: "play_door_sound",  // 대화 표시와 동시에 문 소리
  },
  // play_bell_sound 이벤트 노드는 별도로 EventNode로 정의됨
  shop_menu: {
    type: "choice",
    speakerKey: "npc_merchant",
    textKey: "shop.menu",
    choices: {
      buy: {
        textKey: "shop.choice.buy",
        nextNodeKey: "buy_flow",
      },
      sell: {
        textKey: "shop.choice.sell",
        nextNodeKey: "sell_flow",
      },
      leave: {
        textKey: "shop.choice.leave",
        nextNodeKey: "farewell",
        onSelectedCallbackKey: "close_shop_ui",  // 선택 시 UI 닫기
      }
    }
  }
};

// 이벤트 노드
const bellSoundEvent: EventNode = {
  type: "event",
  eventKey: "play_bell_sound",
  position: { x: 300, y: 200 }
};
```

---

## 7. 요약

* **Discriminated Union** + **로컬라이징 키** 조합으로
  타입 안정성과 다국어 지원을 모두 확보.
* `CallbackKey`로 **게임 로직**(애니메이션, 변수 갱신 등)을
  대화 진행 흐름과 느슨하게 결합.
* `speed`, `shuffle`, `isSkippable` 같은 **품질-of-라이프 옵션**으로
  플레이 경험을 세밀하게 조정 가능.

### v2.0 시스템의 이점

* **씬 기반 구조화**: SceneNode로 대화를 논리적 단위로 그룹화
* **이벤트 통합**: EventNode로 게임 로직을 대화 흐름에 자연스럽게 삽입
* **유연한 생명주기**: onEnter/onShow/onTrySkip/onExit으로 세밀한 제어
* **단일 캔버스**: 여러 씬을 한 화면에서 시각화하여 전체 흐름 파악 용이
* **다중 연결**: EventNode의 다중 부모 지원으로 재사용성 향상