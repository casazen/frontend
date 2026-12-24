import { COMPLIANCE_ARCHIVE_ERROR, complianceArchiveErrorCode } from '@/api/compliance-archive.api';
import { getHttpStatus } from '@/lib/api-errors';

export function receiptSummaryRefusal(error: unknown): 'notFound' | 'coverageInvalid' | undefined {
  if (getHttpStatus(error) === 404) return 'notFound';
  return complianceArchiveErrorCode(error) === COMPLIANCE_ARCHIVE_ERROR.proofCoverageInvalid ? 'coverageInvalid' : undefined;
}
