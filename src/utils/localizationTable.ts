export type LocalizationKeyType = "all" | "speaker" | "text" | "choice" | "other";
export type LocalizationUsageFilter = "all" | "used" | "unused";
export type LocalizationEntry = [string, string];

export interface LocalizationFilterOptions {
  searchTerm: string;
  keyType: LocalizationKeyType;
  emptyOnly: boolean;
  usage: LocalizationUsageFilter;
}

export const getLocalizationKeyType = (key: string): Exclude<LocalizationKeyType, "all"> => {
  if (/(^|_)npc_\d+$/.test(key)) return "speaker";
  if (/(^|_)line_\d+$/.test(key)) return "text";
  if (/(^|_)choice_\d+$/.test(key)) return "choice";
  return "other";
};

export const filterLocalizationEntries = (
  entries: LocalizationEntry[],
  filters: LocalizationFilterOptions,
  getUsageCount: (key: string) => number = () => 0
): LocalizationEntry[] => {
  const query = filters.searchTerm.trim().toLowerCase();

  return entries.filter(([key, text]) => {
    const value = text || "";

    if (query && !key.toLowerCase().includes(query) && !value.toLowerCase().includes(query)) {
      return false;
    }

    if (filters.keyType !== "all" && getLocalizationKeyType(key) !== filters.keyType) {
      return false;
    }

    if (filters.emptyOnly && value.trim().length > 0) {
      return false;
    }

    const usageCount = getUsageCount(key);
    if (filters.usage === "used" && usageCount === 0) {
      return false;
    }
    if (filters.usage === "unused" && usageCount > 0) {
      return false;
    }

    return true;
  });
};

export const createBulkLocalizationPatch = (
  keys: string[],
  newText: string
): Record<string, string> => {
  return keys.reduce<Record<string, string>>((patch, key) => {
    patch[key] = newText;
    return patch;
  }, {});
};
