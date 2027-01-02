import { Icon } from '@explorer/ui';

type Props = {
  title: string;
  detail?: string;
  kind?: 'loading' | 'empty' | 'unavailable' | 'error';
};

export function ActivityState({ title, detail, kind = 'empty' }: Props) {
  const failed = kind === 'error';
  const icon = {
    loading: 'refresh',
    empty: 'search',
    unavailable: 'info',
    error: 'warning',
  } as const;
  return (
    <div className="activity-state" data-kind={kind} role={failed ? 'alert' : 'status'}>
      <Icon name={icon[kind]} />
      <div>
        <strong>{title}</strong>
        {detail && <p>{detail}</p>}
      </div>
    </div>
  );
}
