import { shortTeamName } from '../utils'
import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'
import { Icon } from './icons'

export default function FavoritesList({ favorites, onSelectTeam, onBack }) {
  const { t } = useTranslation()

  return (
    <div className="ft-fade">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('common:back.default')}
      </button>

      <h3 className="ft-page-title"><Icon name="star" size={20} />{t('football:fav.title')}</h3>

      {favorites.length === 0 ? (
        <EmptyState icon="star">{t('football:fav.empty')}</EmptyState>
      ) : (
        <div className="ft-card">
          <ul className="list-group list-group-flush ft-stagger">
            {favorites.map((f) => (
              <li
                key={f.teamId}
                className="list-group-item d-flex align-items-center gap-3 py-3"
                role="button"
                tabIndex={0}
                onClick={() => onSelectTeam(f.teamId)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelectTeam(f.teamId))}
              >
                {f.teamCrest && <img src={f.teamCrest} alt="" width="28" height="28" loading="lazy" />}
                <span className="fw-medium" title={f.teamName}>{shortTeamName(f.teamName)}</span>
                <Icon name="chevron-right" size={16} className="ms-auto text-secondary" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
