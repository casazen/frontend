import { useParams } from 'react-router-dom';
import { StatementDetailView } from '@/features/owner-portal/statement-detail-view';

export function OwnerStatementDetail() {
  const { statementId } = useParams<{ statementId: string }>();
  return <StatementDetailView statementId={statementId} />;
}
