import { ApiClient } from '@/api/client';
import type { ReportEmailChoice, ReportEmailSettings } from '@/types/report-suite-money.types';

const PATH = '/reports/suite/email';

export const reportEmailApi = {
  get: () => ApiClient.get<ReportEmailSettings>(PATH),
  enable: (choice: ReportEmailChoice) => ApiClient.put<ReportEmailSettings>(PATH, choice),
  disable: () => ApiClient.delete<ReportEmailSettings>(PATH),
};
