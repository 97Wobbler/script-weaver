import path from "node:path";
import { createHash } from "node:crypto";
import { exportToZepQuizLegacyJSON } from "../src/utils/importExport";
import type { LocalizationData } from "../src/store/localizationStore";
import type { NodeWrapper } from "../src/types/dialogue";
import { ArtifactStore } from "./artifactStore";
import { buildCompatibilityReport } from "./compatibility";
import type {
  PublishRequestBody,
  PublishedArtifactVersion,
  PublishResponseBody,
  PublishServiceOptions,
} from "./types";

export class PublishServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
  }
}

export class PublishService {
  private readonly store: ArtifactStore;
  private readonly now: () => Date;
  private readonly baseUrl: string;

  constructor(options: PublishServiceOptions) {
    this.store = new ArtifactStore(options.dataDir);
    this.now = options.now || (() => new Date());
    this.baseUrl = (options.baseUrl || "").replace(/\/$/, "");
  }

  async publish(projectId: string, body: PublishRequestBody): Promise<PublishResponseBody> {
    const templateKey = body.templateKey?.trim();
    if (!projectId.trim()) {
      throw new PublishServiceError("projectId is required", 400);
    }
    if (!templateKey) {
      throw new PublishServiceError("templateKey is required", 400);
    }

    const warnings: PublishedArtifactVersion["warnings"] = [];
    const legacyArtifact = body.legacyArtifact || (body.nodes
      ? exportToZepQuizLegacyJSON(body.nodes, body.localizationData || {}, {
          onWarning: (warning) => warnings.push(warning),
        })
      : undefined);

    if (!legacyArtifact) {
      throw new PublishServiceError("Either nodes or legacyArtifact is required", 400);
    }

    validateLegacyArtifact(legacyArtifact);
    const compatibility = buildCompatibilityReport(body.nodes, warnings);
    if (compatibility.errors.length > 0) {
      throw new PublishServiceError(`Publish compatibility check failed: ${compatibility.errors[0].message}`, 422);
    }

    const publishedAt = this.now().toISOString();
    const version = createVersion(publishedAt);
    const v3Artifact = body.v3Artifact || (body.nodes
      ? buildScriptWeaverV3Artifact(body.templateName, body.nodes, body.localizationData || {})
      : undefined);
    const legacyUrl = this.buildLegacyUrl(templateKey);
    const v3Url = v3Artifact ? this.buildV3Url(templateKey, version) : undefined;
    const manifestUrl = this.buildManifestUrl(templateKey);
    const manifest = {
      templateKey,
      version,
      legacyUrl,
      v3Url,
      legacySha256: sha256(legacyArtifact),
      v3Sha256: v3Artifact ? sha256(v3Artifact) : undefined,
      publishedAt,
    };
    const record: PublishedArtifactVersion = {
      projectId,
      templateKey,
      templateName: body.templateName,
      version,
      legacyArtifact,
      v3Artifact,
      manifest,
      compatibility,
      warnings,
      createdAt: publishedAt,
      publishedAt,
    };

    await this.store.saveVersion(record);

    return {
      projectId,
      templateKey,
      version,
      legacyUrl,
      v3Url,
      manifestUrl,
      manifest,
      compatibility,
      warnings,
      legacyArtifact,
    };
  }

  async getLatestLegacyArtifact(templateKey: string) {
    const version = await this.store.findLatestByTemplateKey(templateKey);
    if (!version) {
      throw new PublishServiceError(`No published artifact found for templateKey "${templateKey}"`, 404);
    }
    return version.legacyArtifact;
  }

  async getLegacyArtifactVersion(templateKey: string, version: string) {
    const record = await this.store.findVersionByTemplateKey(templateKey, version);
    if (!record) {
      throw new PublishServiceError(
        `No published artifact found for templateKey "${templateKey}" and version "${version}"`,
        404
      );
    }
    return record.legacyArtifact;
  }

  async getLatestManifest(templateKey: string) {
    const version = await this.store.findLatestByTemplateKey(templateKey);
    if (!version) {
      throw new PublishServiceError(`No published manifest found for templateKey "${templateKey}"`, 404);
    }
    return version.manifest;
  }

  async getManifestVersion(templateKey: string, version: string) {
    const record = await this.store.findVersionByTemplateKey(templateKey, version);
    if (!record) {
      throw new PublishServiceError(
        `No published manifest found for templateKey "${templateKey}" and version "${version}"`,
        404
      );
    }
    return record.manifest;
  }

  async getV3ArtifactVersion(templateKey: string, version: string) {
    const record = await this.store.findVersionByTemplateKey(templateKey, version);
    if (!record?.v3Artifact) {
      throw new PublishServiceError(
        `No published v3 artifact found for templateKey "${templateKey}" and version "${version}"`,
        404
      );
    }
    return record.v3Artifact;
  }

  private buildLegacyUrl(templateKey: string): string {
    return `${this.baseUrl}/api/zep-quiz/dialogues/${templateKey}.json`;
  }

  private buildManifestUrl(templateKey: string): string {
    return `${this.baseUrl}/api/zep-quiz/dialogues/${templateKey}/manifest.json`;
  }

  private buildV3Url(templateKey: string, version: string): string {
    return `${this.baseUrl}/api/zep-quiz/dialogues/${templateKey}/versions/${version}.v3.json`;
  }
}

export const createDefaultDataDir = (cwd = process.cwd()): string => {
  return process.env.SCRIPT_WEAVER_DATA_DIR || path.join(cwd, ".script-weaver-data");
};

const createVersion = (isoTimestamp: string): string => {
  return isoTimestamp.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
};

const validateLegacyArtifact = (artifact: unknown): void => {
  if (!artifact || typeof artifact !== "object") {
    throw new PublishServiceError("legacyArtifact must be an object", 400);
  }

  const candidate = artifact as { content?: unknown; metadata?: { localizeKeys?: unknown } };
  if (!candidate.content || typeof candidate.content !== "object" || Array.isArray(candidate.content)) {
    throw new PublishServiceError("legacyArtifact.content must be an object", 400);
  }

  if (!Array.isArray(candidate.metadata?.localizeKeys)) {
    throw new PublishServiceError("legacyArtifact.metadata.localizeKeys must be an array", 400);
  }
};

const sha256 = (value: unknown): string => {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
};

const buildScriptWeaverV3Artifact = (
  templateName: string | undefined,
  nodes: Record<string, NodeWrapper>,
  localizationData: LocalizationData
) => {
  const scenes = Object.fromEntries(
    Object.values(nodes)
      .filter((node) => node.nodeType === "scene")
      .map((node) => [
        node.scene.key,
        {
          startNodeKey: node.scene.startNodeKey || "",
        },
      ])
  );

  return {
    version: "3.0.0",
    templateName,
    scenes,
    nodes,
    localizationData,
  };
};
