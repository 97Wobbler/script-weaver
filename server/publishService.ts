import path from "node:path";
import { exportToZepQuizLegacyJSON } from "../src/utils/importExport";
import { ArtifactStore } from "./artifactStore";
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

    const publishedAt = this.now().toISOString();
    const version = createVersion(publishedAt);
    const record: PublishedArtifactVersion = {
      projectId,
      templateKey,
      templateName: body.templateName,
      version,
      legacyArtifact,
      v3Artifact: body.v3Artifact,
      warnings,
      createdAt: publishedAt,
      publishedAt,
    };

    await this.store.saveVersion(record);

    return {
      projectId,
      templateKey,
      version,
      legacyUrl: this.buildLegacyUrl(templateKey),
      v3Url: body.v3Artifact ? `${this.baseUrl}/api/zep-quiz/dialogues/${templateKey}/versions/${version}.v3.json` : undefined,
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

  private buildLegacyUrl(templateKey: string): string {
    return `${this.baseUrl}/api/zep-quiz/dialogues/${templateKey}.json`;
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
