# 대화 시스템 타입 정의 문서 (TypeScript)

> **최종 업데이트**: 2025-01-13
> **버전**: 3.0 (통합 타겟 패턴 + ConditionRouterNode 추가)

## 1. 열거형 `DialogueSpeed`

| 값        | 설명            |
| -------- | ------------- |
| `SLOW`   | 느린 속도로 글자를 출력 |
| `NORMAL` | 기본 속도         |
| `FAST`   | 빠른 속도         |

> 출력 속도를 모든 대화 노드에서 **선택적**으로 지정할 수 있습니다.

---

## 2. 통합 타겟 타입 `DialogueTarget` (v3.0)

```ts
export interface DialogueTarget {
  targetType: "event" | "dialogue" | "condition-router";
  targetKey: string;
  description?: string; // 기획자용 메모
}
```

* **용도**: 모든 노드의 "다음으로 가는 곳"을 통일된 패턴으로 표현
* **주요 필드**
  * `targetType` – 대상 노드 타입
    * `"event"` – 이벤트 노드
    * `"dialogue"` – 대화 노드
    * `"condition-router"` – 조건 판별 노드
  * `targetKey` – 대상 노드의 키
  * `description` – 기획자용 메모 (선택적)

* **Export 시 처리 규칙**:
  * `targetType === "event"`:
    * 이벤트의 `childNodeKey`가 있으면 → 그 대화의 `onEnterCallbackKey`로 설정
    * 이벤트의 `childNodeKey`가 없으면 → `callbackKey`로만 설정
  * `targetType === "dialogue"` → `nextNodeKey`로 설정
  * `targetType === "condition-router"` → 조건 판별 로직 실행 후 분기

---

## 3. 공통 구조 `BaseDialogue`

| 필드                   | 타입                              | 필수 | 설명                              |
| -------------------- | ------------------------------- | -- | ------------------------------- |
| `type`               | `"text" \| "choice" \| "input"` | ✅  | 노드 종류 식별자 (Discriminated Union) |
| `speakerKey`         | `string`                        | –  | 발화 캐릭터의 로컬라이징 키                 |
| `textKey`            | `string`                        | –  | 화면에 표시할 텍스트의 로컬라이징 키            |
| `onEnterCallbackKey` | `string`                        | –  | 노드 진입 시 호출할 콜백 식별자 (Export 시 자동 계산) |
| `onExitCallbackKey`  | `string`                        | –  | 노드 종료 시 호출할 콜백 식별자 (Export 시 자동 계산) |
| `isSkippable`        | `boolean`                       | –  | 플레이어가 스킵(자동 진행) 가능 여부           |
| `onTrySkipTarget`    | `DialogueTarget`                | –  | (v2.0) 스킵 시도 시 연결 대상 (이벤트 또는 대화) |
| `onShow`             | `{ chipId: string; eventKey: string }` | –  | (v2.0) 대화 표시와 동시에 실행할 이벤트 칩 |
| `speed`              | `DialogueSpeed`                 | –  | (v3.0) 글자 출력 속도 (모든 노드에서 사용 가능) |

> **모든** 대화 노드는 `BaseDialogue` 속성을 공유합니다.
>
> **v2.0 추가 필드**:
> - `onShow`: 대화가 화면에 표시될 때 동시에 실행되는 이벤트 (예: 효과음 재생)
> - `onTrySkipTarget`: 플레이어가 대화를 스킵하려고 할 때 연결 대상
>
> **v3.0 변경사항**:
> - `speed`: TextDialogue, ChoiceDialogue에서만 사용 → BaseDialogue로 이동 (모든 노드에서 사용 가능)

---

## 4. 노드별 세부 타입

### 4-1. `TextDialogue`

```ts
export interface TextDialogue extends BaseDialogue {
  type: "text";
  nextTarget?: DialogueTarget; // v3.0: 통합 타겟 패턴
}
```

* **용도**: 텍스트 한 줄(또는 여러 줄)을 보여준 뒤 자동으로 다음 노드로 넘어감.
* **주요 필드**

  * `nextTarget` – (v3.0) 이어질 노드의 타겟 정보. 없으면 대화 종료 또는 외부에서 제어.
  * `speed` – (v3.0) BaseDialogue로 이동, 모든 노드에서 사용 가능.

---

### 4-2. `ChoiceDialogue`

```ts
export interface ChoiceDialogue extends BaseDialogue {
  type: "choice";
  choices: {
    [choiceKey: string]: {
      textKey: string;
      nextTarget: DialogueTarget; // v3.0: 통합 타겟 패턴
    };
  };
  shuffle?: boolean;
}
```

* **용도**: 여러 선택지를 제시하고, 선택 결과에 따라 분기.
* **주요 필드**

  * `choices` – 선택지 집합.

    * `textKey` - 선택지에 표시될 문장.
    * `nextTarget` - (v3.0) 해당 선택 시 이동할 타겟 정보 (이벤트 또는 대화).
      * `targetType === "event"` + 이벤트의 `childNodeKey` 있음 → 그 대화의 `onEnterCallbackKey`로 설정
      * `targetType === "event"` + 이벤트의 `childNodeKey` 없음 → `onSelectedCallbackKey`로만 설정
      * `targetType === "dialogue"` → `nextNodeKey`로 설정
  * `shuffle` – `true`일 경우 선택지 순서를 무작위로 섞어 표시.
  * `speed` – (v3.0) BaseDialogue로 이동, 모든 노드에서 사용 가능.

---

### 4-3. `InputDialogue` (v3.0 재설계)

```ts
export interface InputDialogue extends BaseDialogue {
  type: "input";
  placeholder?: string;        // 입력 필드 placeholder
  maxLength?: number;          // 최대 입력 길이
  pattern?: string;            // 정규식 패턴
  validationMessage?: string; // 검증 실패 시 메시지
  nextTarget?: DialogueTarget; // v3.0: 통합 타겟 패턴 (조건 판별 노드로 연결)
}
```

* **용도**: 플레이어 텍스트 입력을 받는 노드. 입력값은 단일 파라미터 "input"으로 전달됨.
* **주요 필드**

  * `placeholder` – 입력 필드에 표시할 placeholder 텍스트 (선택적)
  * `maxLength` – 최대 입력 길이 제한 (선택적)
  * `pattern` – 정규식 패턴 (선택적)
  * `validationMessage` – 검증 실패 시 표시할 메시지 (선택적)
  * `nextTarget` – (v3.0) 입력 후 연결할 타겟 (일반적으로 ConditionRouterNode)
  * `speed` – (v3.0) BaseDialogue로 이동, 모든 노드에서 사용 가능

* **설계 원칙**:
  * InputDialogue는 **입력만 담당** (단순화)
  * 조건 판별은 **ConditionRouterNode**에서 처리
  * 입력값은 단일 파라미터 "input"으로 전달 (variableName 불필요)

> **참고**: InputDialogue는 v3.0에서 재설계되었으며, 에디터에서 노드 생성 UI는 STORY-003에서 구현 예정입니다.

---

### 4-4. `ConditionRouterNode` (v3.0 추가)

```ts
export interface ConditionRouterNode {
  type: "condition-router";
  conditions: {
    [conditionKey: string]: {
      description: string;        // 기획자용 메모: "입력값이 '정답'과 일치하면", "player.level > 10이면" 등
      nextTarget: DialogueTarget; // 조건 만족 시 이동할 타겟
    };
  };
  defaultNextTarget?: DialogueTarget; // 모든 조건 불일치 시 이동할 타겟
  position: { x: number; y: number }; // 캔버스 좌표
}
```

* **용도**: 입력값 또는 플레이어 상태를 기반으로 1~n개의 조건 중 하나로 분기하는 라우터 노드.
* **주요 필드**

  * `conditions` – 조건 집합
    * `description` – 기획자용 메모 (조건 판별 로직 설명)
    * `nextTarget` – 조건 만족 시 이동할 타겟
  * `defaultNextTarget` – 모든 조건이 불일치할 때 이동할 타겟 (선택적)

* **사용 시나리오**:
  1. **InputDialogue → ConditionRouterNode**: 입력값을 기반으로 분기
     * 예: "입력값이 '정답'과 일치하면" → 성공 분기
     * 예: "입력값이 '정답'과 일치하지 않으면" → 실패 분기
  2. **일반 대화 시작 전**: 플레이어 상태를 기반으로 분기
     * 예: "player.level >= 10이면" → 고레벨 분기
     * 예: "player.level < 10이면" → 저레벨 분기

* **설계 원칙**:
  * 기획자는 각 조건에 **메모만 작성** (description)
  * 실제 조건 판별 로직은 **개발자가 구현** (callbackKey)
  * 파라미터 구조는 개발자가 결정 (에디터에서 명시 불필요)

* **연결 제약사항** ⚠️:
  * **라우터 → 라우터**: 금지 (무한 루프 방지)
  * **라우터 → 이벤트**: 허용
  * **라우터 → 대화**: 허용
  * **이벤트 → 라우터**: 허용

---

### 4-5. `SceneNode` (v2.0 추가)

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

### 4-6. `EventNode` (v2.0 추가)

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
  * **이벤트 → ConditionRouter**: 허용 (v3.0)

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

## 5. 노드 연결 규칙 (v3.0)

다음 표는 노드 간 연결 허용 여부를 명시합니다:

| From | To | 허용 여부 | 비고 |
|------|-----|----------|------|
| Dialogue | Dialogue | ✅ | 일반적인 대화 흐름 |
| Dialogue | Event | ✅ | onExit, onSelected 등 |
| Dialogue | ConditionRouter | ✅ | InputDialogue → ConditionRouter |
| Event | Dialogue | ✅ | onEnter |
| Event | Event | ❌ | 금지 (이벤트 체인 방지) |
| Event | ConditionRouter | ✅ | 허용 |
| ConditionRouter | Dialogue | ✅ | 조건 분기 결과 |
| ConditionRouter | Event | ✅ | 조건 분기 결과 |
| ConditionRouter | ConditionRouter | ❌ | 금지 (무한 루프 방지) |

**연결 규칙 요약**:
- ✅ **허용**: 대화 → 대화, 대화 → 이벤트, 대화 → 라우터, 이벤트 → 대화, 이벤트 → 라우터, 라우터 → 대화, 라우터 → 이벤트
- ❌ **금지**: 이벤트 → 이벤트, 라우터 → 라우터

---

## 6. 액션 타입 `DialogueAction` (레거시)

> **v3.0 참고**: `DialogueAction`은 레거시 타입입니다. 새로운 코드에서는 `DialogueTarget`을 사용하세요.

```ts
export interface DialogueAction {
  nextNodeKey?: string;
  callbackKey?: string;
}
```

* **nextNodeKey** – 분기 후 이동할 노드.
* **callbackKey** – 분기 직후 수행할 별도 로직.

---

## 7. 상위 집합 타입들

```ts
export type Dialogue = TextDialogue | ChoiceDialogue | InputDialogue;
```

* **Dialogue** – 3가지 대화 노드 타입으로만 구성되는 합집합(Discriminated Union).

```ts
export type EditorNode = Dialogue | SceneNode | EventNode | ConditionRouterNode;
```

* **EditorNode** (v3.0) – 에디터에서 다룰 수 있는 모든 노드 타입의 합집합.
  * 대화 노드: TextDialogue, ChoiceDialogue, InputDialogue
  * 씬 노드: SceneNode
  * 이벤트 노드: EventNode
  * 조건 라우터 노드: ConditionRouterNode (v3.0)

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

## 8. 사용 예시 스케치

### 기본 대화 시나리오 (v3.0)

```ts
const introScene: Scene = {
  start: {
    type: "text",
    speakerKey: "hero",
    textKey: "intro.line1",
    nextTarget: {
      targetType: "dialogue",
      targetKey: "askName"
    },
    speed: DialogueSpeed.NORMAL,
  },
  askName: {
    type: "input",
    speakerKey: "hero",
    textKey: "intro.askName",
    placeholder: "이름을 입력하세요",
    maxLength: 20,
    nextTarget: {
      targetType: "condition-router",
      targetKey: "nameCheckRouter"
    }
  },
  nameCheckRouter: {
    type: "condition-router",
    conditions: {
      success: {
        description: "입력값이 유효한 이름이면",
        nextTarget: {
          targetType: "dialogue",
          targetKey: "greet"
        }
      },
      fail: {
        description: "입력값이 유효하지 않으면",
        nextTarget: {
          targetType: "dialogue",
          targetKey: "nameRetry"
        }
      }
    }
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
        nextTarget: {
          targetType: "event",
          targetKey: "close_shop_ui_event",
          description: "선택 시 UI 닫기"
        }
        // close_shop_ui_event의 childNodeKey가 "farewell"이면
        // Export 시: onSelectedCallbackKey = "close_shop_ui_event", nextNodeKey = "farewell"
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

## 9. 요약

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

### v3.0 시스템의 이점

* **통합 타겟 패턴**: 모든 노드의 "다음으로 가는 곳"을 `DialogueTarget`으로 통일
* **일관성**: TextDialogue, ChoiceDialogue, InputDialogue 모두 동일한 패턴 사용
* **확장성**: ConditionRouterNode로 복잡한 조건 분기 지원
* **단순화**: InputDialogue는 입력만 담당, 조건 판별은 별도 노드로 분리
* **기획자 친화**: 기획자는 메모만 작성, 개발자가 로직 구현