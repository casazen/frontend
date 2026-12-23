import { useState } from 'react';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, FolderOpen, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterRow, FilterSearchInput } from '@/components/shared/filter-row';
import { EmptyState } from '@/components/shared/empty-state';
import { ownerPortalApi } from '@/api/ownerPortal.api';
import { formatStayDate } from '@/lib/stay-dates';
import type { OwnerDocument, OwnerDocumentExpiryState, OwnerDocumentVersion, OwnerDocumentVersionState } from '@/types';
import { formatBytes, otherVersions, primaryVersion, safeDownloadName } from './owner-portal-model';
import { ownerPortalPaths } from './paths';
import { StatusPill, type PillTone, TOUCH } from './portal-parts';
import { useOwnerDownload } from './use-owner-download';
import { ReaderStatePill } from './owner-document-reader-state';

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

const EXPIRY_TONE: Record<Exclude<OwnerDocumentExpiryState, 'none'>, PillTone> = {
  valid: 'success',
  expiring: 'warning',
  expired: 'danger',
};

const VERSION_TONE: Record<OwnerDocumentVersionState, PillTone> = {
  current: 'success',
  upcoming: 'info',
  superseded: 'neutral',
  expired: 'danger',
};

interface DocumentsListProps {
  documents: readonly OwnerDocument[];
  emptyText: string;
  emptyHint: string;
  testId?: string;
  headingAs?: 'h2' | 'h3';
  onDownloaded?: (document: OwnerDocument) => void;
}

export function DocumentsList({ documents, emptyText, emptyHint, testId = 'owner-documents', headingAs: Heading = 'h3', onDownloaded }: DocumentsListProps) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const visible = documents.filter(document => matchesSearch([document.title, document.propertyName, t(`ownerPortal.documents.type.${document.type}`)].join(' '), query));
  const { download, busyKey } = useOwnerDownload();

  if (documents.length === 0) {
    return (
      <div data-testid={`${testId}-empty`}>
        <EmptyState icon={FolderOpen} title={emptyText} titleAs={Heading} description={emptyHint} />
      </div>
    );
  }

  const fetchVersion = async (document: OwnerDocument, version: OwnerDocumentVersion) => {
    const saved = await download(
      version.id,
      () => ownerPortalApi.downloadDocument(document.id, version.id),
      safeDownloadName(version.fileName, version.contentType, document.title),
    );
    if (saved) onDownloaded?.(document);
  };

  const versionLine = (version: OwnerDocumentVersion) => {
    const parts: string[] = [t('ownerPortal.documents.version', { number: version.versionNumber })];
    if (version.effectiveFrom) parts.push(t('ownerPortal.documents.effectiveFrom', { date: formatStayDate(version.effectiveFrom, i18n.language, DATE) }));
    if (version.expiresOn) parts.push(t('ownerPortal.documents.expiresOn', { date: formatStayDate(version.expiresOn, i18n.language, DATE) }));
    parts.push(formatBytes(version.sizeBytes, i18n.language));
    return parts.filter(Boolean).join(' · ');
  };

  return (
    <>
      {documents.length > 1 || query ? (
        <FilterRow
          label={t('listView.filters.title')}
          search={<FilterSearchInput label={t('financeFlow.findDocument')} placeholder={t('financeFlow.findDocument')} value={query} onChange={(event) => setQuery(event.target.value)} />}
        />
      ) : null}
      {!visible.length ? <p role="status">{t('listView.noResults.title')}</p> : null}
      <ul className="divide-y border-y" data-testid={testId}>
        {visible.map((document) => {
          const primary = primaryVersion(document);
          const older = otherVersions(document);
          return (
            <li key={document.id} className="min-w-0 py-4" data-testid="owner-document">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Heading className="break-words text-base font-semibold">{document.title}</Heading>
                  <p className="text-sm text-muted-foreground">
                    {t(`ownerPortal.documents.type.${document.type}`)}
                    {document.propertyName ? ` · ${document.propertyName}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {document.readerState ? <ReaderStatePill state={document.readerState} /> : null}
                  {document.expiryState !== 'none' ? (
                    <StatusPill tone={EXPIRY_TONE[document.expiryState]} data-testid="owner-document-expiry">
                      {document.expiresOn
                        ? t(`ownerPortal.documents.expiry.${document.expiryState}`, { date: formatStayDate(document.expiresOn, i18n.language, DATE) })
                        : t(`ownerPortal.documents.expiryNoDate.${document.expiryState}`)}
                    </StatusPill>
                  ) : null}
                </div>
              </div>

              {primary ? (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {primary.state !== 'current' ? (
                      <StatusPill tone={VERSION_TONE[primary.state]} data-testid="owner-document-version-state">
                        {t(`ownerPortal.documents.versionState.${primary.state}`)}
                      </StatusPill>
                    ) : null}
                    <span className="min-w-0 break-words text-muted-foreground">{versionLine(primary)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className={TOUCH}
                      disabled={busyKey !== null}
                      loading={busyKey === primary.id}
                      onClick={() => void fetchVersion(document, primary)}
                      aria-label={t('ownerPortal.documents.downloadAria', { title: document.title, number: primary.versionNumber })}
                      data-testid="owner-document-download"
                    >
                      <Download aria-hidden="true" className="h-4 w-4" />
                      {t('ownerPortal.documents.download')}
                    </Button>
                    <Button asChild variant="outline" className={TOUCH}>
                      <Link to={`${ownerPortalPaths.messages}?topic=document&documentId=${encodeURIComponent(document.id)}`}>
                        <MessageSquare aria-hidden="true" className="h-4 w-4" />
                        {t('ownerPortal.documents.ask')}
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">{t('ownerPortal.documents.noVersion')}</p>
              )}

              {older.length > 0 ? (
                <details className="mt-3">
                  <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded-md text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {t('ownerPortal.documents.olderVersions', { count: older.length })}
                  </summary>
                  <ul className="space-y-2 pt-1">
                    {older.map((version) => (
                      <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="min-w-0 break-words">
                          <StatusPill tone={VERSION_TONE[version.state]} className="mr-2">
                            {t(`ownerPortal.documents.versionState.${version.state}`)}
                          </StatusPill>
                          {versionLine(version)}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          className={TOUCH}
                          disabled={busyKey !== null}
                          loading={busyKey === version.id}
                          onClick={() => void fetchVersion(document, version)}
                          aria-label={t('ownerPortal.documents.downloadAria', { title: document.title, number: version.versionNumber })}
                        >
                          <Download aria-hidden="true" className="h-4 w-4" />
                          {t('ownerPortal.documents.download')}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}
