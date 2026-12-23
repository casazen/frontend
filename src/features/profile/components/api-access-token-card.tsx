import { useState } from 'react';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { copyTextToClipboard } from '@/lib/utils';

export function ApiAccessTokenCard() {
  const { t } = useTranslation();
  const { getAccessToken, refreshAccessToken } = useAuth();
  const [isCopying, setIsCopying] = useState(false);

  const handleCopyToken = async () => {
    setIsCopying(true);
    try {
      let token: string | undefined;
      try {
        token = await getAccessToken();
      } catch {
        token = await refreshAccessToken();
      }

      if (!token) {
        toast.error(t('profile.tokenUnavailable'));
        return;
      }

      await copyTextToClipboard(token);
      toast.success(t('profile.tokenCopied'));
    } catch {
      toast.error(t('profile.tokenCopyError'));
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <PanelSection level={2} title={t('profile.apiToken')}>
      <p className="text-[13px]">{t('profile.apiTokenDescription')}</p>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground md:rounded-md md:border md:border-input md:px-3 md:py-1">
        <span>{t('profile.tokenHidden')}<span className="max-md:hidden"> ·</span></span>
        <Button type="button" variant="outline" size="sm" className="max-md:min-h-12 max-md:w-full pointer-coarse:min-h-11" onClick={() => void handleCopyToken()} disabled={isCopying}>
          <Copy className="size-4" aria-hidden="true" />{isCopying ? t('profile.copying') : t('profile.copyToken')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t('profile.tokenPasteInstructions')}</p>
    </PanelSection>
  );
}
