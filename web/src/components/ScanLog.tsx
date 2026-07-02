import { useI18n } from '../i18n'
import type { LogEntry } from '../hooks/useScan'

export function ScanLog({ log }: { log: LogEntry[] }) {
  const { t } = useI18n()

  const line = (e: LogEntry): string => {
    switch (e.kind) {
      case 'start':
        return t('log.start', { subnet: e.subnet ?? '' })
      case 'new':
        return t('log.newFound', { ip: e.ip ?? '', name: e.name ?? '' })
      case 'found':
        return t('log.found', { ip: e.ip ?? '', name: e.name ?? '' })
      case 'done':
        return t('log.done', { count: e.count ?? 0 })
    }
  }

  return (
    <div className="panel log-wrap">
      <div className="panel-title">{t('log.title')}</div>
      {log.length === 0 ? (
        <div className="log-empty">{t('log.waiting')}</div>
      ) : (
        <div className="log-body">
          {log.map((e) => (
            <div key={e.id} className={`log-line ${e.kind}`}>
              <span className="t">›</span>
              <span>{line(e)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
