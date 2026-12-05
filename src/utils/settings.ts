import { storeGet, storeRemove, storeSet } from './storage';

const STORAGE_KEY_CLAUDE_API_KEY = 'ja-claude-api-key';

export const getClaudeApiKey = async (): Promise<string> => {
  return storeGet<string>(STORAGE_KEY_CLAUDE_API_KEY, '');
};

export const saveClaudeApiKey = async (apiKey: string): Promise<void> => {
  await storeSet(STORAGE_KEY_CLAUDE_API_KEY, apiKey.trim());
};

export const clearClaudeApiKey = async (): Promise<void> => {
  await storeRemove(STORAGE_KEY_CLAUDE_API_KEY);
};
