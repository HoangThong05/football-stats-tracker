import { useEffect } from 'react'

const SITE = 'https://football-stats-tracker-jet.vercel.app'

function setTag(tag, key, value, attr, content) {
  let el = document.head.querySelector(`${tag}[${key}="${value}"]`)
  const created = !el
  if (created) {
    el = document.createElement(tag)
    el.setAttribute(key, value)
    document.head.appendChild(el)
  }
  const before = el.getAttribute(attr)
  el.setAttribute(attr, content)
  return () => (created ? el.remove() : el.setAttribute(attr, before))
}

/**
 * SEO cho trang gioi thieu va trang thong tin (LP-05): tieu de, mo ta, canonical theo tung trang; roi trang thi tra ve nhu cu.
 * The chia se (og:*) la the TINH trong index.html: may quet cua Facebook / Zalo khong chay JavaScript nen moi link dung chung mot the.
 */
export default function usePageMeta({ title, description, path }) {
  useEffect(() => {
    const before = document.title
    if (title) document.title = title
    const undo = [
      setTag('meta', 'name', 'description', 'content', description),
      setTag('link', 'rel', 'canonical', 'href', SITE + path),
    ]
    return () => {
      document.title = before
      undo.forEach((f) => f())
    }
  }, [title, description, path])
}
