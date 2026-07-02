import { useI18n } from '../i18n'

export function AlarmBanner({
  count,
  onReview,
  onDismiss,
}: {
  count: number
  onReview: () => void
  onDismiss: () => void
}) {
  const { t } = useI18n()
  return (
    <div className="alarm" role="alert">
      <span className="pulse" />
      <div className="txt">
        <b>{t('alarm.title')}</b>
        <span>{count === 1 ? t('alarm.single') : t('alarm.body', { count })}</span>
      </div>
      <button className="btn" onClick={onReview}>
        {t('alarm.review')}
      </button>
      <button className="btn btn-ghost" onClick={onDismiss}>
        {t('alarm.dismiss')}
      </button>
    </div>
  )
}
