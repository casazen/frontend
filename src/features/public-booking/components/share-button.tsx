import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Share2 } from 'lucide-react';

type ShareState = 'idle' | 'copied' | 'failed';

async function copyLink(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}

export function ShareButton({ title, url }: { title: string; url: string }) {
  const { t } = useTranslation();
  const [state, setState] = useState<ShareState>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = window.setTimeout(() => setState('idle'), 3500);
    return () => window.clearTimeout(timer);
  }, [state]);

  const share = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    setState((await copyLink(url)) ? 'copied' : 'failed');
  };

  return (
    <>
      <button type="button" className="pp-action" onClick={() => void share()} data-testid="property-share">
        {state === 'copied' ? <Check className="h-5 w-5" aria-hidden /> : <Share2 className="h-5 w-5" aria-hidden />}
        <span>{state === 'copied' ? t('publicProperty.share.copied') : t('publicProperty.share.action')}</span>
      </button>
      <span role="status" className="sr-only">
        {state === 'copied' ? t('publicProperty.share.copiedStatus') : state === 'failed' ? t('publicProperty.share.failed') : ''}
      </span>
    </>
  );
}
