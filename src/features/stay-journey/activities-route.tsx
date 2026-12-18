import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { TodoListPage } from '@/features/todo/todo-list';
import { StayTodoPage } from './stay-todo-page';

export function ActivitiesRoute() {
  const { flags } = useFeatureFlags();
  return flags.stayJourney ? <StayTodoPage /> : <TodoListPage />;
}
