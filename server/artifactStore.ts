import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PublishedArtifactVersion, StoredProject } from "./types";

interface StoreData {
  projects: Record<string, StoredProject>;
}

const emptyStore = (): StoreData => ({ projects: {} });

export class ArtifactStore {
  private readonly filePath: string;

  constructor(private readonly dataDir: string) {
    this.filePath = path.join(dataDir, "publish-store.json");
  }

  async saveVersion(version: PublishedArtifactVersion): Promise<void> {
    const data = await this.readStore();
    const existing = data.projects[version.projectId];
    const project: StoredProject = {
      projectId: version.projectId,
      templateKey: version.templateKey,
      templateName: version.templateName,
      publishedVersions: [...(existing?.publishedVersions || []), version],
      updatedAt: version.publishedAt,
    };

    data.projects[version.projectId] = project;
    await this.writeStore(data);
  }

  async findLatestByTemplateKey(templateKey: string): Promise<PublishedArtifactVersion | undefined> {
    const versions = await this.findVersionsByTemplateKey(templateKey);
    return versions.at(-1);
  }

  async findVersionByTemplateKey(
    templateKey: string,
    version: string
  ): Promise<PublishedArtifactVersion | undefined> {
    const versions = await this.findVersionsByTemplateKey(templateKey);
    return versions.find((candidate) => candidate.version === version);
  }

  private async findVersionsByTemplateKey(templateKey: string): Promise<PublishedArtifactVersion[]> {
    const data = await this.readStore();
    return Object.values(data.projects)
      .filter((project) => project.templateKey === templateKey)
      .flatMap((project) => project.publishedVersions)
      .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
  }

  private async readStore(): Promise<StoreData> {
    try {
      const raw = await readFile(this.filePath, "utf-8");
      const parsed = JSON.parse(raw) as StoreData;
      return parsed.projects ? parsed : emptyStore();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return emptyStore();
      }
      throw error;
    }
  }

  private async writeStore(data: StoreData): Promise<void> {
    await mkdir(this.dataDir, { recursive: true });
    await writeFile(this.filePath, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
  }
}
