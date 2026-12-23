import { Link } from 'react-router-dom';
import { personPreviewPath } from './team-paths';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { OrgSeats } from '@/types/org-team.types';
import type { TFunction } from 'i18next';
import { Building2, Mail, Users } from 'lucide-react';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListCardContent } from '@/components/shared/list-view/list-types';
import { orgRoleLabel } from '../account/account-roles';
import type { PersonRow } from './people-rows';
import { PERSON_DRAWER_KIND } from './person-drawer';
import { PersonStatus } from './person-status';
import { PersonAvatar } from './person-avatar';
import { areaName, ORG_ROLES } from './team-labels';

const RENTAL_AREAS = ['short-rent', 'long-rent'] as const;

const STATUS_RANK: Record<string, number> = { Active: 0, Pending: 1, Expired: 2, Deactivated: 3 };

function areasText(row: PersonRow, t: TFunction): string {
  if (RENTAL_AREAS.every((area) => row.areas.includes(area))) return t('team.list.everyArea');
  return row.areas.length > 0 ? row.areas.map((area) => areaName(area, t)).join(', ') : t('team.list.noAreas');
}

function propertiesText(row: PersonRow, t: TFunction): string | null {
  if (row.status === 'Deactivated') return null;
  return row.propertyScope === 'Selected' ? t('team.list.someProperties') : t('team.list.allProperties');
}

function roleLink(row: PersonRow, t: TFunction) {
  return (
    <Link to={personPreviewPath(row.key)} className="inline-flex min-h-8 items-center text-primary-text underline underline-offset-4 pointer-coarse:min-h-11" title={t('team.preview.detail')}>
      {orgRoleLabel(row.role, t)}
      <span className="sr-only"> · {t('team.preview.detail')} · {row.name}</span>
    </Link>
  );
}

export function usePeopleList(seats?: OrgSeats) {
  const { t } = useTranslation();

  return useMemo(
    () =>
      defineList<PersonRow>({
        key: 'org-people',
        title: t('team.title'),
        rowKey: (row) => row.key,
        rowLabel: (row) => row.name,
        columns: [
          {
            id: 'person',
            label: t('team.list.columns.person'),
            always: true,
            default: true,
            rowHeader: true,
            sort: (row) => row.name,
            render: (row, cell) => (
              <div className="flex min-w-0 items-center gap-3">
                <PersonAvatar name={row.name} />
                <div className="min-w-0">
                  {cell.open(row.name)}
                  <span className="block break-words text-sm font-normal text-foreground/70">
                    {row.email}
                    {row.isMe ? ` · ${t('team.list.you')}` : ''}
                    {row.invitedByName ? ` · ${t('team.list.invitedBy', { name: row.invitedByName })}` : ''}
                  </span>
                </div>
              </div>
            ),
          },
          {
            id: 'role',
            label: t('team.list.columns.role'),
            default: true,
            sort: (row) => ORG_ROLES.indexOf(row.role),
            render: (row) => roleLink(row, t),
          },
          {
            id: 'access',
            label: t('team.list.columns.access'),
            default: true,
            render: (row) => (
              <span className="break-words">{[areasText(row, t), propertiesText(row, t)].filter(Boolean).join(' · ') || '—'}</span>
            ),
          },
          {
            id: 'status',
            label: t('team.list.columns.status'),
            default: true,
            sort: (row) => STATUS_RANK[row.status] ?? 9,
            render: (row) => <PersonStatus row={row} />,
          },
        ],
        search: {
          label: t('team.list.search'),
          placeholder: t('team.list.searchPlaceholder'),
          text: (row) => [row.name, row.email, orgRoleLabel(row.role, t)].join(' '),
        },
        chips: [
          { id: 'all', counted: 'always', label: t('team.list.chips.all'), test: () => true },
          { id: 'active', counted: 'always', count: rows => seats?.activeMembers ?? rows.filter(row => row.status === 'Active').length, label: t('team.list.chips.active'), test: (row) => row.status === 'Active' },
          { id: 'invited', counted: 'always', count: rows => seats?.pendingInvitations ?? rows.filter(row => row.status === 'Pending').length, label: t('teamView.pending'), test: (row) => row.status === 'Pending' },
          { id: 'expired', counted: 'always', label: t('teamView.expired'), test: (row) => row.status === 'Expired' },
          { id: 'deactivated', counted: 'always', label: t('team.list.chips.deactivated'), test: (row) => row.status === 'Deactivated' },
        ],
        filters: [
          {
            id: 'role',
            type: 'select',
            label: t('team.list.filters.role'),
            allLabel: t('team.list.filters.allRoles'),
            options: ORG_ROLES.map((role) => ({ value: role, label: orgRoleLabel(role, t) })),
            test: (row, value) => row.role === value,
          },
          {
            id: 'area',
            type: 'select',
            label: t('team.list.filters.area'),
            allLabel: t('team.list.filters.allAreas'),
            options: RENTAL_AREAS.map((area) => ({ value: area, label: areaName(area, t) })),
            test: (row, value) => row.areas.includes(value),
          },
        ],
        card: (row): ListCardContent => ({
          lead: <PersonAvatar name={row.name} />,
          title: row.name,
          sub: roleLink(row, t),
          status: <PersonStatus row={row} />,
          meta: [
            { icon: Mail, text: row.isMe ? `${row.email} · ${t('team.list.you')}` : row.email, label: t('team.drawer.email') },
            { icon: Building2, text: [areasText(row, t), propertiesText(row, t)].filter(Boolean).join(' · '), label: t('team.list.columns.access') },
          ],
        }),
        detail: { drawerKind: PERSON_DRAWER_KIND },
        rowTone: (row) => (row.status === 'Deactivated' || row.status === 'Expired' ? 'done' : undefined),
        cardsUntil: 'lg',
        csv: false,
        empty: {
          icon: Users,
          title: t('team.list.emptyTitle'),
          description: t('team.list.emptyDescription'),
        },
        noResults: { title: t('team.list.noResults.title'), description: t('team.list.noResults.description') },
        countLabel: (count) => t('team.list.count', { count }),
      }),
    [t, seats],
  );
}
