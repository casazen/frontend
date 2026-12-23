import { MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { whatsAppHref } from '@/lib/whatsapp-link';

interface WhatsAppButtonProps {
  phone: string | null | undefined;
  message?: string;
  size?: 'default' | 'sm';
  className?: string;
  testId?: string;
}

export function WhatsAppButton({ phone, message, size = 'default', className, testId }: WhatsAppButtonProps) {
  const { t } = useTranslation();
  const href = phone ? whatsAppHref(phone, message) : null;
  if (!href) return null;
  return (
    <Button asChild variant="outline" size={size} className={cn('min-h-11 md:min-h-9', className)}>
      <a href={href} target="_blank" rel="noopener noreferrer" data-testid={testId}>
        <MessageCircle className="size-4" aria-hidden="true" />
        {t('whatsAppLink.open')}
        <span className="sr-only"> {t('whatsAppLink.newTab')}</span>
      </a>
    </Button>
  );
}
