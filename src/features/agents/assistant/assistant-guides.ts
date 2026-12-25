export const ASSISTANTS = ['claude', 'chatgpt'] as const;
export type AssistantName = (typeof ASSISTANTS)[number];

export const ASSISTANT_NAMES: Record<AssistantName, string> = { claude: 'Claude', chatgpt: 'ChatGPT' };

/** Where the assistant takes a new address. */
export const ASSISTANT_PAGES: Record<AssistantName, string> = {
  claude: 'https://claude.ai/customize/connectors',
  chatgpt: 'https://chatgpt.com/',
};

const GUIDES: Record<AssistantName, { it: string; en: string }> = {
  claude: {
    it: 'https://support.claude.com/it/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
    en: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
  },
  chatgpt: {
    it: 'https://help.openai.com/it-it/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt',
    en: 'https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt',
  },
};

export function assistantGuide(assistant: AssistantName, language: string): string {
  return GUIDES[assistant][language.startsWith('it') ? 'it' : 'en'];
}
