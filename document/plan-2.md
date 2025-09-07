## Answers

0. 우선 "이벤트"는 Dialouge 시스템에서 아래와 같이 분류된다.

   - TextDialogue는 onEnter, onShow, onTrySkip, onExit을 optional하게 가진다.
   - ChoiceDialogue는 onEnter, onShow, onTrySkip을 optional하게 가진다. 그리고 각 선택지에 대해서 onSelected를 optional하게 가진다.
     - 정확히는 각 선택지에 대해서 아래의 4가지 케이스가 가능하다. (병기한 타입은 편집기 내에서 사용되는 타입이 아닌, 최종적으로 출력되는 대화시스템의 JSON에서 적용되는 choice의 타입이다.)
     - 1. 선택지가 아무런 연결을 가지지 않음
       - { choiceTextKey: string, nextNodeKey: undefined, onSelectedCallbackKey: undefined }
     - 2. 선택지가 다른 dialogue로 직접 연결
       - { choiceTextKey: string, nextNodeKey: string, onSelectedCallbackKey: undefined }
     - 3. 선택지가 다른 event로 직접 연결, 그 이벤트는 자식 노드가 없음
       - { choiceTextKey: string, nextNodeKey: string, onSelectedCallbackKey: string }
     - 4. 선택지가 다른 event로 직접 연결, 그 이벤트가 다른 dialogue로 연결
       - { choiceTextKey: string, nextNodeKey: string, onSelectedCallbackKey: string }
       - 그리고 자식 노드로 연결된 TextDialogue 또는 ChoiceDialogue가, 부모 이벤트 노드를 onEnter로 가지게 된다.
   - InputDialogue는 onEnter, onShow, onTrySkip, onSubmit를 가진다.
     - InputDialogue는 아직 그 래퍼 노드가 구현되지 않았지만, ChoiceDialogue와 유사하게 여러 자식 노드를 가질 수 있다.
     - ChoiceDiaglogue는 choices: Choice[]를 가지겠지만, InputDialogue는 results: Record<ResultKey, Result>를 가질 것이다.
   - 어떤 Dialogue 앞에 EventNode가 있다면, 그 이벤트 노드가 최종적으로 자식 노드의 Dialogue의 onEnter가 된다.
   - 어떤 EventNode가 자식노드를 가지지 않는다면, 그 부모 Dialogue의 onExit가 된다. (즉, 대화의 종료일 때 이벤트 노드가 있다면 그것이 곧 마지막 대화의 onExit)
   - 어떤 Dialogue 안에는 onShow와 onTrySkip이 있을 수 있다.
     - onShow의 경우, 이벤트는 EventNode로 표현되지 않고, Dialogue의 onShow 슬롯에 장착되는 칩으로 표현된다.
     - onTrySkip은 선택지 노드의 선택지 처럼 별도의 핸들을 가진다. 여기서 이벤트노드가 하나 연결될 수 있고, 아무것도 연결되지 않을 수도 있고, 이벤트 노드가 연결되고 그 이벤트 노드가 자식 대화 노드를 가질 수도 있고, 그냥 대화 노드만 연결될 수도 있다. (선택지 노드에서 choice의 경우와 동일하다.)

1. EventNode의 역할과 연결 방식

   - EventNode는 독립적인 노드로, 부모와 자식 노드로 Dialogue 노드를 가질 수 있다.
   - EventNode는 여러 Dialogue 노드로부터 공유될 수 있다. 즉, EventNode는 여러 부모를 가질 수 있다.
   - EventNode는 하나의 자식 노드를 가질 수 있다. (하지만, 추후에 어떤 조건을 체크하는 EventNode가 추가될 예정이고, 조건의 결과에 따라 여러 자식 노드를 가질 수 있을 것이다.)

2. EventAction의 구체적 의미

   - eventKey와 actionKey가 혼용되어 있는데, 어쨌든 게임엔진에 전달할 콜백의 키로 같은 것을 의미하고 같은 역할을 한다. eventKey로 통일하자.
   - 어떤 이벤트 노드가 대화 노드의 부모라면, 그 이벤트 노드가 가지는 eventKey는 자식 대화 노드가 의미하는 Dialogue의 onEnter가 된다. 이 이벤트가 끝나면 자식 대화 노드의 dialogue가 재생된다. 반대로 말하면, onEnter가 끝나면 자식 대화 노드의 dialogue가 재생된다.
   - 어떤 이벤트 노드가 자식 노드가 없다면, 그 부모 대화 노드의 onExit가 된다. 그 부모 대화 노드가 끝날 때 이 이벤트가 실행된다.
   - 어떤 이벤트 칩이 대화 노드의 onShow에 장착되어 있다면, 그 Dialogue가 보여질 때 실행되는 이벤트 키 값으로 지정된 것이다. 그 이벤트는 대화가 표시될 때 동시에 수행된다.
   - 어떤 이벤트 노드가 대화 노드의 onTrySkip 핸들에 의해 연결되어 있다면, 그 Dialogue에 해당 대화를 취소하려고 할때 실행되는 이벤트 키 값으로 지정된 것이다.

3. EventNode의 시각적 표현

   - 텍스트 노드가 파란색, 선택지 노드가 초록색 계열의 박스인데, 이벤트 노드는 무채색 계열의 박스로 표현
   - EventNode는 이벤트 키값 텍스트를 표시하고, 크기는 다른 노드와 다르게 정할 필요는 없다. (어차피 한 한줄의 정보만 표시하므로 높이가 작게 표시되긴 할 것)

4. EventNode의 편집 방식

   - actionKey는 eventKey와 혼용된 용어. eventKey로 통일.
   - eventKey는 PropertyPanel에서 편집할 수 있다.

5. EventNode의 생성 방식

   - 좌측 도구 패널에서 생성한다. 독립적으로 생성하고 나중에 연결한다. TextDialouge 노드와 연결된 상태로 생성될 필요가 없다.

6. EventNode의 생명 주기

   - EventNode가 삭제되면, 연결된 부모 및 자식의 Dialogue 노드의 연결을 해제한다.
   - EventNode는 복사/붙여넣기가 가능하다.

7. 데이터 구조 관련

   - 기존의 EditorNodeWrapper는 DialogueNode들에 대해서만 사용되는 값이었는데, 이제 EventNode들이 도입됨. 이것들을 위한 새로운 NodeWrapper를 만드는 게 나을지, 아니면 확장해서 써도 될지 고민 중. 이 부분에 대해서는 의견을 말해줘.
   - EventNodeeh postion을 가지고, 드래그로 위치를 변경할 수 있어야 해.

8. EventNode의 구체적인 실제 사용 시나리오: 효과음을 재생하거나, 카메라를 이동시키거나, 오브젝트를 설치하거나, 어떤 결과를 평가하는 것 등.

---

+ 추가로, 지금 types/dialogue.ts 파일에서 노드와 Dialogue의 타입 개념이 혼재되어 있는 것 같음. 둘은 분리되는 것이 맞겠다는 생각.