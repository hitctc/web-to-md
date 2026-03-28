export type ProviderId = 'kimi' | 'minimax' | 'deepseek';

export type RefineMode = 'clean' | 'summary' | 'publish' | 'faithful';

export type OrderedListMarker = 'dot' | 'paren';

export type BulletListMarker = '-' | '*' | '+';

export interface ProviderSettings {
  enabled: boolean;
  apiKey: string;
  model: string;
  timeoutMs: number;
}

export interface MarkdownSettings {
  orderedListMarker: OrderedListMarker;
  bulletListMarker: BulletListMarker;
  headingStyle: 'atx';
  includeCodeFenceLanguage: boolean;
  fileNameTemplate: 'title' | 'date-title';
}

export interface UserSettings {
  schemaVersion: 1;
  defaultProvider: ProviderId;
  defaultRefineMode: RefineMode;
  providers: Record<ProviderId, ProviderSettings>;
  markdown: MarkdownSettings;
}
