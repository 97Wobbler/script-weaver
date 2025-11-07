계획

- onEnter과 onExit 이벤트도 노드로 처리한다.
- 이벤트를 노드 앞에 붙이면 그게 onEnter, 뒤에 붙이면 onExit이다.


최종 결정:
- onEnter: 대화 진입 시 선행 이벤트 (대화 전 준비 작업)
- onShow: 대화 표시와 동시에 발생하는 이벤트
- onTrySkip: 대화 중 스킵 시도 시 발생하는 이벤트 (ESC, 다른 대화로 전환 등)
- onExit: 대화 종료 후 정리 작업

생명주기: onEnter → onShow → onTrySkip(선택적) → onExit

---

### 중간 정리

1. 이벤트(액션) 노드를 추가한다. / 조건 노드는 아직 모르겠다
2. 텍스트 노드 기준으로, 이벤트 노드를 앞에 붙이면 onEnter, 뒤에 붙이면 onExit이다.
3. onShow는 텍스트 노드에 종속된 개념이다. 따라서 연결관계가 아니라, 텍스트 노드 내의 onShow 항목에 eventKey/actionKey만 넣어주는 것으로 표시한다. (내지는 스크래치 코딩에서 변수를 블록으로 만들드싱, 이벤트 노드를 블록으로 만들어서 채우는 방식도 좋음)
4. onTrySkip는 기존의 skippalbe 개념과 연관되어 있으니, 관련해서 수정 필요하다. (예를들어, 스킵이 불가능하다고 명시된 경우에는 onTrySkip을 생성하지 않는다던지? 오히려 만대로 onTrySkip을 생성하면 skippable이 False가 되는건지? 이건 자세히 따져서 규칙을 정하면 될 듯)
5. onTrySkip 뒤에는 이벤트 노드가 올 수도 있고, 대화 노드가 올 수도 있다.
   1. onTrySkip - 이벤트 노드: 이벤트 노드를 연결하면 됨. 시스템 상으로는 onTrySkip에는 nextActionKey만 있는 것
   2. onTrySkip - 대화 노드: 대화 노드를 연결하면 됨. 시스템 상으로는 onTrySkip에는 nextNodeKey만 있는 것. 이 케이스는 다음 노드가 열릴 때 이벤트가 발생하는 케이스까지 onShow를 이용해서 커버 가능함.
   3. onTrySkip - 이벤트 노드 - 대화노드 : 시스템 상으로 nextNodekey만 있지만, 이벤트 노드는 그 노드의 onEnter로 기록
   4. onTrySkip - [연결 없음]: 그냥 종료. onTrySkip: null로 기록
6. 즉, onTrySkip의 타입은 nextNodeKey, actionKey, null 중 하나이다.

### 정리
1. 이벤트 노드 추가
2. 텍스트 노드에, 이벤트 노드를 포함시켜서 넣을 수 있는 onShow 항목 추가. onShow의 타입은 actionKey다.
3. 텍스트 노드에, onTrySkip을 추가. 이 항목이 추가되면 자식 노드를 연결할 수 있는 핸들이 하나 더 추가. 타입은 nextNodeKey | actionKey | null다.
4. 텍스트 노드 직전에 이벤트 노드가 있다면, 이것은 onEnter로 처리. 타입은 actionKey다.
5. 자식 노드가 없는 이벤트 노드가 있다면(즉 대화 분기의 종료인 경우에만), 마지막 텍스트 노드의 onExit로 처리. 타입은 actionKey다.
