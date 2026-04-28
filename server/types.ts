import type { LocalizationData } from "../src/store/localizationStore";
import type { NodeWrapper } from "../src/types/dialogue";
import type { ZepQuizLegacyJSON, ZepQuizLegacyExportWarning } from "../src/utils/importExport";

export interface PublishRequestBody {
  templateKey?: string;
  templateName?: string;
  nodes?: Record<string, NodeWrapper>;
  localizationData?: LocalizationData;
  legacyArtifact?: ZepQuizLegacyJSON;
  v3Artifact?: unknown;
}

export interface PublishedArtifactVersion {
  projectId: string;
  templateKey: string;
  templateName?: string;
  version: string;
  legacyArtifact: ZepQuizLegacyJSON;
  v3Artifact?: unknown;
  warnings: ZepQuizLegacyExportWarning[];
  createdAt: string;
  publishedAt: string;
}

export interface StoredProject {
  projectId: string;
  templateKey: string;
  templateName?: string;
  publishedVersions: PublishedArtifactVersion[];
  updatedAt: string;
}

export interface PublishResponseBody {
  projectId: string;
  templateKey: string;
  version: string;
  legacyUrl: string;
  v3Url?: string;
  warnings: ZepQuizLegacyExportWarning[];
  legacyArtifact: ZepQuizLegacyJSON;
}

export interface PublishServiceOptions {
  dataDir: string;
  baseUrl?: string;
  now?: () => Date;
}
