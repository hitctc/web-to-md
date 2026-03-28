import type { RefineMarkdownInput } from '@/types/ai';

import { refineWithDeepSeek } from './providers/deepseek';
import { refineWithKimi } from './providers/kimi';
import { refineWithMiniMax } from './providers/minimax';

// provider 差异统一通过 registry 分发，background 不直接关心各家实现细节。
export async function refineMarkdown(input: RefineMarkdownInput): Promise<string> {
  switch (input.provider) {
    case 'kimi':
      return refineWithKimi(input);
    case 'minimax':
      return refineWithMiniMax(input);
    case 'deepseek':
      return refineWithDeepSeek(input);
  }
}
