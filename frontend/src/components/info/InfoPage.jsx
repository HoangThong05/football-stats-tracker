import './loadInfoTexts.js'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { LEAGUES } from '../../constants'
import { INITIAL_ENTRY } from '../../entry'
import { INFO_GROUPS, INFO_PAGES, SUPPORT_EMAIL, infoPath } from '../../infoPages'
import { STADIUM } from '../../stadiumArt'
import usePageMeta from '../../usePageMeta'
import DisplayControls from '../DisplayControls'
import FootballMark from '../FootballMark'
import { Icon } from '../icons'
import ImageCreditList from '../ImageCreditList'
import InfoLink from '../InfoLink'
import SiteFooter from '../SiteFooter'
import SocialLinks from '../SocialLinks'
import AuthorProfile from './AuthorProfile'
import { INFO_CONTENT } from './infoContent'

const LIST_TAG = { li: 'ul', dl: 'dl' }

/** Gom cac khoi li / dl lien tiep thanh mot danh sach dung nghia. */
function groupBlocks(blocks) {
  const groups = []
  for (const b of blocks) {
    const last = groups[groups.length - 1]
    if (LIST_TAG[b.type] && last?.type === b.type) last.items.push(b)
    else groups.push({ type: b.type, items: [b] })
  }
  return groups
}

function Block({ type, items, onOpenInfo }) {
  const { t } = useTranslation()
  const text = (key) => t(key, { name: t('common:footer.name') })
  const [b] = items
  if (type === 'li') return <ul>{items.map((i) => <li key={i.key}>{text(i.key)}</li>)}</ul>
  if (type === 'dl') {
    return (
      <dl className="ft-info-dl">
        {items.map((i) => <div key={i.key}><dt>{i.term || text(i.termKey)}</dt><dd>{text(i.key)}</dd></div>)}
      </dl>
    )
  }
  if (type === 'note') return <p className="ft-info-note"><Icon name="info" size={18} /><span>{text(b.key)}</span></p>
  if (type === 'to') {
    const target = INFO_PAGES.find((p) => p.key === b.page)
    return <p><InfoLink className="ft-info-to" page={b.page} onOpen={onOpenInfo}>{t(target.labelKey)}<Icon name="chevron-right" size={16} /></InfoLink></p>
  }
  if (type === 'email') return <p><a className="ft-info-mail" href={`mailto:${SUPPORT_EMAIL}`}><Icon name="mail" size={18} />{SUPPORT_EMAIL}</a></p>
  if (type === 'social') return <SocialLinks detailed />
  if (type === 'images') return <ImageCreditList />
  if (type === 'leagues') {
    return (
      <ul className="ft-info-leagues">
        {LEAGUES.map((l) => <li key={l.code} data-league={l.code}><span aria-hidden="true">{l.short}</span>{l.name}</li>)}
      </ul>
    )
  }
  return <p>{text(b.key)}</p>
}

/**
 * Khung cac trang thong tin (LP-04): /about, /author, /data-sources, /credits, /contact, /terms, /privacy, /guidelines,
 * /disclaimer. Thuan noi dung: khong goi backend, khong dong ho.
 */
export default function InfoPage({ banner, page, display, onEnter, onOpenInfo, onOpenLanding, onAbout }) {
  const { t } = useTranslation()
  const headingRef = useRef(null)
  const coldPage = useRef(INITIAL_ENTRY === 'info' ? page : null)
  const title = t(INFO_PAGES.find((p) => p.key === page)?.labelKey || 'common:footer.about')
  const content = INFO_CONTENT[page]

  usePageMeta({
    title: page === 'author' ? `${t('common:footer.name')} · ${t('common:app.name')}` : `${title} · ${t('common:app.name')}`,
    description: page === 'author' ? t('common:footer.author_intro') : t(content.lead),
    path: infoPath(page),
    noindex: !!content?.draft,
  })

  // Mo thang bang /privacy#push: chunk nap sau nen trinh duyet khong tu cuon toi muc
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [])

  // Chuyen giua cac trang: dua tieu diem ve tieu de moi (ban phim, trinh doc man hinh). Mo thang bang URL thi de nguyen.
  useEffect(() => {
    if (coldPage.current === page) return
    coldPage.current = null
    headingRef.current?.focus({ preventScroll: true })
  }, [page])

  return (
    <div className="ft-info">
      <header className="ft-info-bar" data-bs-theme="dark">
        {banner}
        <div className="ft-container">
          <button type="button" className="ft-info-home" onClick={onOpenLanding} aria-label={t('common:nav.welcome')}>
            <FootballMark size={30} />
            <span className="ft-brand"><span className="ft-brand-l1">{t('common:app.name_l1')}</span>{' '}<span className="ft-brand-l2">{t('common:app.name_l2')}</span></span>
          </button>
          <div className="ft-navbar-tools">
            <DisplayControls {...display} />
            <button type="button" className="ft-login-btn" onClick={() => onEnter()}><Icon name="ball" size={17} /><span>{t('info:ui.open_app')}</span></button>
          </div>
        </div>
      </header>

      {page === 'author' ? (
        <main><AuthorProfile headingRef={headingRef} /></main>
      ) : (
        <main>
          <div className="ft-info-hero" data-bs-theme="dark">
            <img src={STADIUM.desktop} alt="" decoding="async" />
            <div className="ft-container">
              <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
              <p>{t(content.lead)}</p>
            </div>
          </div>
          <div className="ft-container ft-info-body">
            <aside>
              <nav className="ft-info-toc" aria-label={t('info:ui.toc')}>
                <h2>{t('info:ui.toc')}</h2>
                <ol>{content.sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{t(s.title)}</a></li>)}</ol>
              </nav>
            </aside>
            <article>
              {content.draft
                ? <p className="ft-info-draft" role="note"><Icon name="alert" size={20} /><span>{t('info:ui.draft')}</span></p>
                : <p className="ft-info-updated">{t('info:ui.updated')}</p>}
              {content.sections.map((s) => (
                <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`}>
                  <h2 id={`${s.id}-title`}>{t(s.title)}</h2>
                  {groupBlocks(s.blocks).map((g, i) => <Block key={i} {...g} onOpenInfo={onOpenInfo} />)}
                </section>
              ))}
              <nav className="ft-info-next" aria-label={t('info:ui.more')}>
                {(INFO_GROUPS.find((g) => g.pages.some((p) => p.key === page))?.pages || []).filter((p) => p.key !== page).map((p) => (
                  <InfoLink key={p.key} page={p.key} onOpen={onOpenInfo}>{t(p.labelKey)}<Icon name="chevron-right" size={16} /></InfoLink>
                ))}
              </nav>
            </article>
          </div>
        </main>
      )}

      <SiteFooter current={page} onEnter={onEnter} onOpenInfo={onOpenInfo} onOpenLanding={onOpenLanding} onAbout={onAbout} />
    </div>
  )
}
