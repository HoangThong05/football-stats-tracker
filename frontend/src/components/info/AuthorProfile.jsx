import { useTranslation } from 'react-i18next'
import { SUPPORT_EMAIL } from '../../infoPages'
import { STADIUM } from '../../stadiumArt'
import AuthorMark from '../AuthorMark'
import { Icon } from '../icons'
import SocialLinks from '../SocialLinks'

/** Email ca nhan: CHI o trang tac gia (chu du an, LP-01). */
const PERSONAL_EMAIL = 'thong1582005@gmail.com'

const VERBS = [
  { icon: 'standings', title: 'info:author.verb_1', text: 'info:author.verb_1_text' },
  { icon: 'compare', title: 'info:author.verb_2', text: 'info:author.verb_2_text' },
  { icon: 'target', title: 'info:author.verb_3', text: 'info:author.verb_3_text' },
  { icon: 'community', title: 'info:author.verb_4', text: 'info:author.verb_4_text' },
]

const STACK = [
  { labelKey: 'info:author.stack_front', items: ['React 18', 'Vite', 'i18next', 'Bootstrap 5', 'three.js'] },
  { labelKey: 'info:author.stack_back', items: ['Java 21', 'Spring Boot 3'] },
  { labelKey: 'info:author.stack_data', items: ['PostgreSQL', 'football-data.org'] },
]

/** Trang tac gia: dau chu cai lon tren san dem, cau chuyen du an, cong nghe that cua ma nguon, kenh lien he. */
export default function AuthorProfile({ headingRef }) {
  const { t } = useTranslation()
  const name = t('common:footer.name')
  return (
    <>
      <section className="ft-author-hero" data-bs-theme="dark">
        <img className="ft-author-bg" src={STADIUM.desktop} alt="" decoding="async" />
        <div className="ft-container">
          <div className="ft-author-id">
            <p className="ft-author-role">{t('common:footer.role')}</p>
            <h1 ref={headingRef} tabIndex={-1}>{name}</h1>
            <p className="ft-author-lead">{t('info:author.lead')}</p>
            <ul className="ft-author-facts">
              <li>{t('info:author.kicker_program')}</li>
              <li>{t('info:author.kicker_class')}</li>
              <li>{t('info:author.kicker_school')}</li>
            </ul>
            <SocialLinks />
          </div>
          <div className="ft-author-photo">
            <AuthorMark name={name} size="hero" />
          </div>
        </div>
      </section>

      <div className="ft-container ft-author-body">
        <section className="ft-author-story" aria-labelledby="ft-author-story">
          <h2 id="ft-author-story">{t('info:author.story_title')}</h2>
          <div>
            <p>{t('info:author.story_1')}</p>
            <p>{t('info:author.story_2', { name })}</p>
          </div>
        </section>

        <ol className="ft-author-verbs">
          {VERBS.map((v) => (
            <li key={v.title}>
              <Icon name={v.icon} size={26} />
              <strong>{t(v.title)}</strong>
              <span>{t(v.text)}</span>
            </li>
          ))}
        </ol>

        <section className="ft-author-stack" aria-labelledby="ft-author-stack">
          <div>
            <h2 id="ft-author-stack">{t('info:author.stack_title')}</h2>
            <p>{t('info:author.stack_text')}</p>
          </div>
          <dl>
            {STACK.map((s) => (
              <div key={s.labelKey}><dt>{t(s.labelKey)}</dt><dd>{s.items.join(' · ')}</dd></div>
            ))}
          </dl>
        </section>

        <section className="ft-author-contact" aria-labelledby="ft-author-contact">
          <h2 id="ft-author-contact">{t('info:author.contact_title')}</h2>
          <p>{t('info:author.contact_text', { name })}</p>
          <div className="ft-author-mails">
            <a href={`mailto:${PERSONAL_EMAIL}`}><small>{t('info:author.email_personal')}</small>{PERSONAL_EMAIL}</a>
            <a href={`mailto:${SUPPORT_EMAIL}`}><small>{t('info:author.email_support')}</small>{SUPPORT_EMAIL}</a>
          </div>
          <SocialLinks detailed />
        </section>
      </div>
    </>
  )
}
