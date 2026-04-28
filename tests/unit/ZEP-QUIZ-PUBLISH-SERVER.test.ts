import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createHttpServer } from "../../server/httpServer";
import { importZepQuizLegacyJSON } from "../../server/legacyImport";
import { PublishService, PublishServiceError } from "../../server/publishService";
import type { NodeWrapper } from "@/types/dialogue";

const position = { x: 0, y: 0 };

const createNodes = (textKeyRef: string): Record<string, NodeWrapper> => ({
  scene_intro: {
    nodeKey: "scene_intro",
    nodeType: "scene",
    scene: {
      key: "intro",
      startNodeKey: "intro_01",
    },
    position,
  },
  intro_01: {
    nodeKey: "intro_01",
    nodeType: "dialogue",
    dialogue: {
      type: "text",
      speakerKeyRef: "npc_guide",
      textKeyRef,
    },
    position,
  },
});

describe("ZEP Quiz publish server", () => {
  let dataDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(dataDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    dataDirs = [];
  });

  const createTempDataDir = async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "script-weaver-publish-"));
    dataDirs.push(dir);
    return dir;
  };

  it("publishes repeated template versions and returns latest and historical legacy artifacts", async () => {
    const dataDir = await createTempDataDir();
    const dates = [
      new Date("2026-04-28T01:00:00.000Z"),
      new Date("2026-04-28T02:00:00.000Z"),
    ];
    const service = new PublishService({
      dataDir,
      baseUrl: "http://localhost:4317",
      now: () => dates.shift() || new Date("2026-04-28T03:00:00.000Z"),
    });

    const first = await service.publish("project_1", {
      templateKey: "quiz_template_intro",
      nodes: createNodes("intro_line_01"),
      localizationData: {
        npc_guide: "Guide",
        intro_line_01: "Hello",
      },
    });
    const second = await service.publish("project_1", {
      templateKey: "quiz_template_intro",
      nodes: createNodes("intro_line_02"),
      localizationData: {
        npc_guide: "Guide",
        intro_line_02: "Updated",
      },
    });

    expect(first.version).not.toBe(second.version);
    expect(second.legacyUrl).toBe("http://localhost:4317/api/zep-quiz/dialogues/quiz_template_intro.json");
    expect(second.manifest).toMatchObject({
      templateKey: "quiz_template_intro",
      version: second.version,
      legacyUrl: second.legacyUrl,
      v3Url: second.v3Url,
      publishedAt: "2026-04-28T02:00:00.000Z",
    });
    expect(second.manifest.legacySha256).toHaveLength(64);
    expect(second.manifest.v3Sha256).toHaveLength(64);
    expect(second.compatibility).toEqual({
      errors: [],
      warnings: [],
    });

    await expect(service.getLegacyArtifactVersion("quiz_template_intro", first.version)).resolves.toMatchObject({
      metadata: {
        localizeKeys: ["intro_line_01", "npc_guide"],
      },
    });
    await expect(service.getLatestLegacyArtifact("quiz_template_intro")).resolves.toMatchObject({
      metadata: {
        localizeKeys: ["intro_line_02", "npc_guide"],
      },
    });
    await expect(service.getLatestManifest("quiz_template_intro")).resolves.toMatchObject({
      version: second.version,
      legacySha256: second.manifest.legacySha256,
    });
    await expect(service.getV3ArtifactVersion("quiz_template_intro", second.version)).resolves.toMatchObject({
      version: "3.0.0",
      scenes: {
        intro: {
          startNodeKey: "intro_01",
        },
      },
      localizationData: {
        npc_guide: "Guide",
        intro_line_02: "Updated",
      },
    });
  });

  it("returns 404 for missing templateKey through the HTTP API", async () => {
    const dataDir = await createTempDataDir();
    const service = new PublishService({ dataDir });
    const server = createHttpServer(service);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;

    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/zep-quiz/dialogues/missing.json`);
      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        error: 'No published artifact found for templateKey "missing"',
      });
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it("rejects invalid publish requests", async () => {
    const dataDir = await createTempDataDir();
    const service = new PublishService({ dataDir });

    await expect(service.publish("project_1", { templateKey: "quiz_template_intro" })).rejects.toMatchObject({
      statusCode: 400,
      message: "Either nodes or legacyArtifact is required",
    } satisfies Partial<PublishServiceError>);
  });

  it("rejects missing scene starts as compatibility errors", async () => {
    const dataDir = await createTempDataDir();
    const service = new PublishService({ dataDir });
    const nodes = createNodes("intro_line_01");
    nodes.scene_intro = {
      ...nodes.scene_intro,
      nodeType: "scene",
      scene: {
        key: "intro",
      },
    };

    await expect(
      service.publish("project_1", {
        templateKey: "quiz_template_intro",
        nodes,
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      message: 'Publish compatibility check failed: Scene "intro" has no startNodeKey and cannot be published.',
    });
  });

  it("rejects router without fallback and unconnected event guardrail errors", async () => {
    const dataDir = await createTempDataDir();
    const service = new PublishService({ dataDir });
    const nodes: Record<string, NodeWrapper> = {
      ...createNodes("intro_line_01"),
      router_1: {
        nodeKey: "router_1",
        nodeType: "condition-router",
        router: {
          type: "condition-router",
          conditions: {
            pass: {
              description: "passes",
              nextTarget: {
                targetType: "dialogue",
                targetKey: "intro_01",
              },
            },
          },
          position,
        },
        position,
      },
      event_orphan: {
        nodeKey: "event_orphan",
        nodeType: "event",
        event: {
          eventKey: "orphan",
        },
        position,
      },
    };

    await expect(
      service.publish("project_1", {
        templateKey: "quiz_template_intro",
        nodes,
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      message: "Publish compatibility check failed: Condition router must define a fallback target before publish.",
    });
  });

  it("imports existing legacy JSON into script-weaver nodes for round-trip export", async () => {
    const dataDir = await createTempDataDir();
    const service = new PublishService({ dataDir });
    const legacyArtifact = {
      content: {
        intro: {
          intro_01: {
            type: "text" as const,
            speakerKey: "npc_guide",
            textKey: "intro_line_01",
            nextNodeKey: "intro_02",
          },
          intro_02: {
            type: "text" as const,
            textKey: "intro_line_02",
          },
        },
      },
      metadata: {
        localizeKeys: ["intro_line_01", "intro_line_02", "npc_guide"],
      },
    };

    const nodes = importZepQuizLegacyJSON(legacyArtifact);
    const response = await service.publish("project_1", {
      templateKey: "quiz_template_intro",
      nodes,
    });

    expect(response.legacyArtifact.content.intro.intro_01).toMatchObject({
      type: "text",
      speakerKey: "npc_guide",
      textKey: "intro_line_01",
      nextNodeKey: "intro_02",
    });
    expect(response.legacyArtifact.metadata.localizeKeys).toEqual([
      "intro_line_01",
      "intro_line_02",
      "npc_guide",
    ]);
  });
});
