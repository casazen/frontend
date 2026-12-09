import type { RemoteCommandSource } from '../types';
import { DEFAULT_DEBOUNCE_MS, DEFAULT_MIN_CHARS } from '../use-remote-commands';

/**
 * Several remote sources as one: each is asked once its own minimum is reached, all together, and the answers are put one after the other in
 * the order of the sources. A source that fails gives nothing and does not take the others with it (the guide still answers when the server
 * search is refused or down).
 */
export function combineRemoteSources(...sources: readonly RemoteCommandSource[]): RemoteCommandSource {
  return {
    debounceMs: Math.max(...sources.map((source) => source.debounceMs ?? DEFAULT_DEBOUNCE_MS)),
    minChars: Math.min(...sources.map((source) => source.minChars ?? DEFAULT_MIN_CHARS)),
    search: async (query, options) => {
      const asked = sources.filter((source) => query.length >= (source.minChars ?? DEFAULT_MIN_CHARS));
      const answers = await Promise.allSettled(asked.map((source) => source.search(query, options)));
      return answers.flatMap((answer) => (answer.status === 'fulfilled' ? answer.value : []));
    },
  };
}
