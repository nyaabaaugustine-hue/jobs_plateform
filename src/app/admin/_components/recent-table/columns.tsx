'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { Subscribe } from '@tanstack/react-table';
import { differenceInCalendarDays, endOfToday, format, parseISO } from 'date-fns';
import { CircleAlertIcon, CircleCheckIcon, Clock3Icon, LoaderIcon, UserRound } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import type { DataTableFeatures } from '@/lib/data-table-features';

import type { RecentRow } from './schema';

function billingIcon(billing: string) {
  switch (billing) {
    case 'Paid':
      return <CircleCheckIcon className="fill-green-500 stroke-primary-foreground dark:fill-green-600" />;
    case 'Pending':
      return <LoaderIcon />;
    case 'Overdue':
      return <CircleAlertIcon className="text-amber-600 dark:text-amber-500" />;
    case 'Trial':
      return <Clock3Icon className="text-muted-foreground" />;
    default:
      return null;
  }
}

export const recentColumns: ColumnDef<DataTableFeatures, RecentRow>[] = [
  {
    id: 'select',
    header: ({ table }) => (
      <div className="flex items-center justify-center">
        <Subscribe
          source={table.atoms.rowSelection}
          selector={() =>
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected() && 'indeterminate')
          }
        >
          {(checked) => (
            <Checkbox
              checked={checked}
              onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
              aria-label="Select all applications on this page"
            />
          )}
        </Subscribe>
      </div>
    ),
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Subscribe source={row.table.atoms.rowSelection} selector={(selection) => Boolean(selection?.[row.id])}>
          {(checked) => (
            <Checkbox
              checked={checked}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label={`Select ${row.original.name}`}
            />
          )}
        </Subscribe>
      </div>
    ),
    enableHiding: false,
  },
  {
    accessorKey: 'name',
    header: 'Candidate',
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-md border bg-muted">
          <UserRound className="size-4 text-muted-foreground" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-end justify-between gap-3">
            <div className="grid min-w-0 gap-0.5">
              <span className="truncate text-sm font-medium leading-none">{row.original.name}</span>
              <span className="truncate text-xs leading-none text-muted-foreground">#{row.original.id}</span>
            </div>
          </div>
        </div>
      </div>
    ),
    enableHiding: false,
  },
  {
    id: 'search',
    accessorFn: (row) => `${row.id} ${row.name} ${row.email}`,
    filterFn: 'includesString',
    enableHiding: true,
  },
  {
    accessorKey: 'status',
    header: 'Status',
    filterFn: 'equalsString',
    cell: ({ row }) => (
      <Badge variant="outline" className="px-1.5 text-muted-foreground">
        {row.original.status}
      </Badge>
    ),
  },
  {
    accessorKey: 'billing',
    header: 'Billing',
    filterFn: 'equalsString',
    cell: ({ row }) => (
      <Badge variant="outline" className="px-1.5 text-muted-foreground">
        {billingIcon(row.original.billing)}
        {row.original.billing}
      </Badge>
    ),
  },
  {
    accessorKey: 'plan',
    header: 'Role',
    cell: ({ row }) => <span className="text-sm">{row.original.plan}</span>,
  },
  {
    id: 'joinedWindow',
    accessorFn: (row) => {
      const daysSinceJoined = differenceInCalendarDays(endOfToday(), parseISO(row.joined));

      if (daysSinceJoined <= 30) return ['30', '90'];
      if (daysSinceJoined <= 90) return ['90'];
      return [];
    },
    filterFn: 'arrIncludes',
    enableHiding: true,
  },
  {
    accessorKey: 'joined',
    header: 'Applied',
    cell: ({ row }) => {
      const appliedAt = parseISO(row.original.joined);

      return (
        <div className="grid gap-0.5">
          <span className="text-sm">{format(appliedAt, 'do MMMM yyyy')}</span>
          <span className="text-xs text-muted-foreground">at {format(appliedAt, 'h:mm a')}</span>
        </div>
      );
    },
  },
];
