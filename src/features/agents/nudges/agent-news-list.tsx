import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAgentsStore } from '../agents-store';
import { useAgentText } from '../use-agent-text';
import { noticeText, nudgeId, type AgentNews, type NoticeText } from './nudge-model';

function textOf(news: AgentNews): NoticeText {
  switch (news.kind) {
    case 'suggestion': return { title: news.suggestion.title, detail: { key: 'agents.suggestion.shallI' } };
    case 'improvement': return { title: news.improvement.title, detail: news.improvement.text };
    case 'notice': return noticeText([news.notice]);
    case 'handedOver': return noticeText(news.notices);
  }
}

export function AgentNewsList({ news, onOpen }: { news: readonly AgentNews[]; onOpen: () => void }) {
  const { t } = useTranslation();
  const say = useAgentText();
  const open = useAgentsStore((store) => store.open);
  if (news.length === 0) return null;
  return (
    <ul role="list" aria-label={t('nav.agents')} className="divide-y border-b" data-testid="agent-news">
      {news.map((item) => {
        const { title, detail } = textOf(item);
        return (
          <li key={nudgeId(item)}>
            <button
              type="button"
              aria-haspopup="dialog"
              className="flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left text-sm outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              onClick={() => {
                onOpen();
                open(item);
              }}
            >
              <span aria-hidden="true" className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-(--ametista-100) text-(--ametista-700)"><Sparkles className="size-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold wrap-anywhere">{say(title)}</span>
                <span className="block text-xs text-foreground/70 wrap-anywhere">{say(detail)}</span>
              </span>
              {item.kind === 'suggestion' || item.kind === 'improvement' ? <span className="mt-1 shrink-0 text-sm font-semibold text-primary-text">{t('agents.question.see')}</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
