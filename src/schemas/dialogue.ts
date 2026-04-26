import { z } from "zod";

// 열거형 스키마
export const DialogueSpeedSchema = z.enum(["SLOW", "NORMAL", "FAST"]);

const isJsonValue = (value: unknown): boolean => {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return true;
  }

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (Array.isArray(value)) {
    return value.every(isJsonValue);
  }

  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  if (Object.getPrototypeOf(value) !== Object.prototype) {
    return false;
  }

  return Object.values(value).every(isJsonValue);
};

const isPlainJsonObject = (value: unknown): value is Record<string, unknown> => {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.values(value).every(isJsonValue)
  );
};

export const DialogueMetadataEntrySchema = z
  .object({
    type: z.string().refine((value) => value.trim().length > 0, {
      message: "metadata.type must not be empty",
    }),
    key: z.string().refine((value) => value.trim().length > 0, {
      message: "metadata.key must not be empty",
    }),
    params: z.unknown().refine(isPlainJsonObject, {
      message: "metadata.params must be a plain JSON object",
    }).optional(),
  })
  .passthrough();

// v3.0: 통합 타겟 타입 스키마
export const DialogueTargetSchema = z.object({
  targetType: z.enum(["event", "dialogue", "condition-router", "end"]),
  targetKey: z.string(),
  description: z.string().optional(),
}).passthrough();

// 액션 스키마
export const DialogueActionSchema = z.object({
  nextNodeKey: z.string().optional(),
  callbackKey: z.string().optional(),
}).passthrough();

export const OnShowChipSchema = z.object({
  chipId: z.string(),
  eventKey: z.string(),
}).passthrough();

const OnShowListSchema = z.preprocess((value) => {
  if (value === null || value === undefined) return undefined;
  const chips = Array.isArray(value) ? value : [value];
  const validChips = chips.filter(
    (chip) =>
      chip &&
      typeof chip === "object" &&
      !Array.isArray(chip) &&
      typeof (chip as { chipId?: unknown }).chipId === "string" &&
      typeof (chip as { eventKey?: unknown }).eventKey === "string"
  );
  return validChips.length > 0 ? validChips : undefined;
}, z.array(OnShowChipSchema).optional());

// 기본 대화 스키마
export const BaseDialogueSchema = z.object({
  type: z.enum(["text", "choice", "input"]),
  // 실제 텍스트 필드
  speakerText: z.string().optional(),
  contentText: z.string().optional(),
  // 키 참조 필드 (LocalizationStore 연동)
  speakerKeyRef: z.string().optional(),
  textKeyRef: z.string().optional(),
  // 스킵 가능 여부 및 onTrySkip 연결 정보 (v3.0: DialogueTarget 타입 사용)
  isSkippable: z.boolean().optional(),
  onTrySkipTarget: DialogueTargetSchema.optional(),
  // onShow 이벤트 칩 (텍스트/선택지 공통)
  onShow: OnShowListSchema,
  // v3.0: 글자 출력 속도 (모든 노드에서 사용 가능)
  speed: DialogueSpeedSchema.optional(),
  metadata: z.array(DialogueMetadataEntrySchema).optional(),
}).passthrough();

// 텍스트 노드 스키마
export const TextDialogueSchema = BaseDialogueSchema.extend({
  type: z.literal("text"),
  nextNodeKey: z.string().optional(),
  // speed는 BaseDialogueSchema로 이동 (v3.0)
});

// 선택지 노드 스키마
export const ChoiceDialogueSchema = BaseDialogueSchema.extend({
  type: z.literal("choice"),
  choices: z
    .record(
      z.object({
        // 선택지 실제 텍스트 및 키 참조 (둘 다 선택적, 최소 하나만 존재해도 허용)
        choiceText: z.string().optional(),
        textKeyRef: z.string().optional(),
        nextNodeKey: z.string(),
        onSelectedCallbackKey: z.string().optional(),
      }).passthrough()
    )
    .optional()
    .default({}),
  // speed는 BaseDialogueSchema로 이동 (v3.0)
  shuffle: z.boolean().optional(),
});

// 입력 노드 스키마 (v3.0 재설계)
export const InputDialogueSchema = BaseDialogueSchema.extend({
  type: z.literal("input"),
  // 입력 필드 속성
  placeholder: z.string().optional(),
  maxLength: z.number().optional(),
  pattern: z.string().optional(),
  // v3.0: 통합 타겟 패턴
  nextTarget: DialogueTargetSchema.optional(),
});

// 합집합 스키마 (Discriminated Union)
export const DialogueSchema = z.discriminatedUnion("type", [TextDialogueSchema, ChoiceDialogueSchema, InputDialogueSchema]);

// v3.0: ConditionRouterNode 스키마
export const ConditionRouterNodeSchema = z.object({
  type: z.literal("condition-router"),
  conditions: z.record(
    z.string(),
    z.object({
      description: z.string(),
      nextTarget: DialogueTargetSchema,
    })
  ),
  defaultNextTarget: DialogueTargetSchema.optional(),
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
}).passthrough();

export const SceneMetaSchema = z.object({
  key: z.string(),
  description: z.string().optional(),
  startNodeKey: z.string().optional(),
}).passthrough();

export const EventActionSchema = z.object({
  eventKey: z.string(),
  description: z.string().optional(),
}).passthrough();

// ConditionRouterNode 래퍼 스키마
export const ConditionRouterNodeWrapperSchema = z.object({
  nodeKey: z.string(),
  nodeType: z.literal("condition-router"),
  router: ConditionRouterNodeSchema,
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  hidden: z.boolean().optional(),
}).passthrough();

export const EndNodeSchema = z.object({
  type: z.literal("end"),
  label: z.string().optional(),
  description: z.string().optional(),
}).passthrough();

export const EndNodeWrapperSchema = z.object({
  nodeKey: z.string(),
  nodeType: z.literal("end"),
  end: EndNodeSchema,
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  hidden: z.boolean().optional(),
}).passthrough();

// 에디터 노드 래퍼 스키마
export const EditorNodeWrapperSchema = z.object({
  nodeKey: z.string(),
  nodeType: z.literal("dialogue"),
  dialogue: DialogueSchema,
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  hidden: z.boolean().optional(),
}).passthrough();

export const SceneNodeWrapperSchema = z.object({
  nodeKey: z.string(),
  nodeType: z.literal("scene"),
  scene: SceneMetaSchema,
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  hidden: z.boolean().optional(),
}).passthrough();

export const EventNodeWrapperSchema = z.object({
  nodeKey: z.string(),
  nodeType: z.literal("event"),
  event: EventActionSchema,
  childNodeKey: z.string().optional(),
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  hidden: z.boolean().optional(),
}).passthrough();

export const NodeWrapperSchema = z.discriminatedUnion("nodeType", [
  EditorNodeWrapperSchema,
  SceneNodeWrapperSchema,
  EventNodeWrapperSchema,
  ConditionRouterNodeWrapperSchema,
  EndNodeWrapperSchema,
]);

export const NodeMapSchema = z.record(z.string(), NodeWrapperSchema);

export const LocalizationDataSchema = z.record(z.string(), z.string());

export const ScriptWeaverExportV3Schema = z.object({
  version: z.string(),
  templateName: z.string().optional(),
  nodes: NodeMapSchema,
  localizationData: LocalizationDataSchema.optional().default({}),
  metadata: z.object({
    exportedAt: z.string(),
    totalNodes: z.number(),
    totalKeys: z.number(),
  }).passthrough().optional(),
}).passthrough();

// 씬 스키마 - nodeKey를 키로 사용하는 Record 구조
export const SceneSchema = z.record(
  z.string(), // nodeKey (키값)
  z.object({
    nodeKey: z.string(),
    dialogue: DialogueSchema,
    position: z.object({
      x: z.number(),
      y: z.number(),
    }),
  })
);

// 템플릿 스키마 - 더 유연한 구조로 변경
export const TemplateDialoguesSchema = z
  .record(
    z.string(), // templateKey
    z.record(
      z.string(), // sceneKey
      SceneSchema
    )
  )
  .default({});

// 더 유연한 Import를 위한 대안 스키마
export const FlexibleTemplateDialoguesSchema = z.record(
  z.record(
    z.record(
      z
        .object({
          nodeKey: z.string().optional(), // nodeKey를 optional로 처리
          dialogue: DialogueSchema,
          position: z.object({
            x: z.number(),
            y: z.number(),
          }),
        })
        .transform((data, ctx) => {
          // nodeKey가 없으면 키값을 사용
          const nodeKey = data.nodeKey || ctx.path[ctx.path.length - 1];
          return {
            ...data,
            nodeKey: typeof nodeKey === "string" ? nodeKey : `node_${Date.now()}`,
          };
        })
    )
  )
);

// 에디터 상태 스키마
export const EditorStateSchema = z.object({
  currentTemplate: z.string(),
  templateData: TemplateDialoguesSchema,
  currentScene: z.string(),
  selectedNodeKey: z.string().optional(),
});

// CSV 관련 스키마
export const DialogueCSVRowSchema = z.object({
  templateKey: z.string(),
  sceneKey: z.string(),
  nodeKey: z.string(),
  textKey: z.string(),
  speakerKey: z.string(),
  type: z.string(),
  choices_textKeys: z.string(),
  choices_nextKeys: z.string(),
});

export const LocalizationCSVRowSchema = z.object({
  key: z.string(),
  ko: z.string(),
});

// 유효성 검사 결과 스키마
export const ValidationResultSchema = z.object({
  isValid: z.boolean(),
  errors: z.array(
    z.object({
      nodeKey: z.string(),
      field: z.string(),
      message: z.string(),
    })
  ),
  warnings: z.array(
    z.object({
      nodeKey: z.string(),
      field: z.string(),
      message: z.string(),
    })
  ),
});

// 타입 추론
export type DialogueSchemaType = z.infer<typeof DialogueSchema>;
export type EditorNodeWrapperSchemaType = z.infer<typeof EditorNodeWrapperSchema>;
export type SceneNodeWrapperSchemaType = z.infer<typeof SceneNodeWrapperSchema>;
export type EventNodeWrapperSchemaType = z.infer<typeof EventNodeWrapperSchema>;
export type ConditionRouterNodeWrapperSchemaType = z.infer<typeof ConditionRouterNodeWrapperSchema>;
export type NodeWrapperSchemaType = z.infer<typeof NodeWrapperSchema>;
export type SceneSchemaType = z.infer<typeof SceneSchema>;
export type TemplateDialoguesSchemaType = z.infer<typeof TemplateDialoguesSchema>;
export type EditorStateSchemaType = z.infer<typeof EditorStateSchema>;

// 타입 추론을 위한 export
export type ValidationError = z.infer<typeof ValidationResultSchema>["errors"][0];
export type ValidationWarning = z.infer<typeof ValidationResultSchema>["warnings"][0];
