import { isHtmlBody, messageDocument } from '@/features/marketing/studio/email-document';
import { cn } from '@/lib/utils';

interface CampaignBodyPreviewProps {
  subject: string;
  body: string;
  frameClassName?: string;
  testId?: string;
}

// Every campaign the server builds is HTML: it is shown as the guest reads it, in the sandboxed frame of the previews, never as its tags.
export function CampaignBodyPreview({ subject, body, frameClassName = 'h-96', testId }: CampaignBodyPreviewProps) {
  return (
    <>
      <p className="font-semibold">{subject}</p>
      {isHtmlBody(body) ? (
        <iframe
          title={subject}
          sandbox=""
          referrerPolicy="no-referrer"
          srcDoc={messageDocument(body)}
          className={cn('mt-3 block w-full rounded-md border-0 bg-white ring-1 ring-border', frameClassName)}
          data-testid={testId}
        />
      ) : (
        <p className="mt-3 whitespace-pre-wrap">{body}</p>
      )}
    </>
  );
}
