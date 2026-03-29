export type ProviderId = 'kimi' | 'minimax' | 'deepseek';

export type RefineMode = 'clean' | 'summary' | 'publish' | 'faithful';

export type OrderedListMarker = 'dot' | 'paren';

export type BulletListMarker = '-' | '*' | '+';

export type MarkdownFileNameTemplate = 'title' | 'date-title';

export type MarkdownHeadingStyle = 'atx';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface ProviderSettings {
  enabled: boolean;
  apiKey: string;
  model: string;
  timeoutMs: number;
}

export type ProviderSettingsPatch = Partial<ProviderSettings>;

export interface MarkdownSettings {
  orderedListMarker: OrderedListMarker;
  bulletListMarker: BulletListMarker;
  headingStyle: MarkdownHeadingStyle;
  includeCodeFenceLanguage: boolean;
  fileNameTemplate: MarkdownFileNameTemplate;
}

export interface UserSettings {
  schemaVersion: 1;
  defaultProvider: ProviderId;
  defaultRefineMode: RefineMode;
  themeMode: ThemeMode;
  providers: Record<ProviderId, ProviderSettings>;
  markdown: MarkdownSettings;
}

export interface UserSettingsPatch {
  defaultProvider?: ProviderId;
  defaultRefineMode?: RefineMode;
  themeMode?: ThemeMode;
  providers?: Partial<Record<ProviderId, ProviderSettingsPatch>>;
  markdown?: Partial<MarkdownSettings>;
}
