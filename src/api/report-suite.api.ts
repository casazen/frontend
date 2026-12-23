import axios from '@/lib/axios';
import { asReport } from '@/api/response-helpers';

export const REPORT_COMPARISONS = ['year', 'previous', 'none'] as const;
export type ReportComparison = (typeof REPORT_COMPARISONS)[number];

export interface ReportSuiteQuery {
  from: string;
  to: string;
  compare: ReportComparison;
  propertyIds: readonly string[];
  currency: string;
}

export interface ReportSuiteDays {
  from: string;
  to: string;
}

export interface ReportSuiteProperty {
  id: string;
  name: string;
  currency: string;
}

/** What the answer of every view opens with: the days, the currency and what the report leaves out. */
export interface ReportSuiteFrame {
  period: ReportSuiteDays;
  comparison: ReportSuiteDays | null;
  today: string;
  currency: string;
  currencies: string[];
  properties: ReportSuiteProperty[];
  otherCurrency: ReportSuiteProperty[];
  choices: ReportSuiteProperty[];
}

export interface ReportSuiteAnswer {
  frame: ReportSuiteFrame;
}

export function reportSuiteParams(query: ReportSuiteQuery): URLSearchParams {
  const params = new URLSearchParams({ from: query.from, to: query.to, compare: query.compare });
  for (const id of query.propertyIds) params.append('propertyId', id);
  if (query.currency) params.set('currency', query.currency);
  return params;
}

export const reportSuiteApi = {
  getView: async <T extends ReportSuiteAnswer>(view: string, query: ReportSuiteQuery): Promise<T> => {
    const path = `/reports/suite/${view}`;
    const res = await axios.get<unknown>(path, { params: reportSuiteParams(query) });
    return asReport<T>(path, res.data);
  },
};
