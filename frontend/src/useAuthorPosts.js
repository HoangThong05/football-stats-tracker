import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from './api'
import { responseError } from './errors'

const PAGE_SIZE = 20 // ForumService.PAGE_SIZE
const START = { items: null, page: 0, hasMore: true, oldest: null, loading: false, error: null }

/**
 * Bai dang cong khai cua mot nguoi, tai tung trang va CHI khi goi loadMore (tab Hoat dong). Dat o component ho so de doi tab
 * khong tai lai.
 *
 * @returns { items: null = chua tai, hasMore, oldest: ngay cua bai cu nhat da tai, loading, error, loadMore }
 */
export function useAuthorPosts(userId, token) {
  const [state, setState] = useState(START)
  const run = useRef(0) // doi tai khoan / ho so: bo cau tra loi cua lan truoc
  const busy = useRef(false)

  useEffect(() => {
    setState(START)
    busy.current = false
    return () => { run.current += 1 }
  }, [userId, token])

  const { page } = state
  const loadMore = useCallback(async () => {
    if (busy.current || userId == null) return
    busy.current = true
    const mine = run.current
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const res = await fetch(`${API_BASE}/forum/posts?author=${userId}&page=${page}`, { headers: authHeaders(token) })
      if (!res.ok) throw await responseError(res)
      const data = await res.json()
      if (mine !== run.current) return
      setState((s) => {
        // Co bai moi dang giua hai lan tai thi trang sau lap lai bai cu. Backend cu bo qua ?author -> loc lai theo tac gia
        const seen = new Set((s.items || []).map((p) => p.id))
        const fresh = data.filter((p) => p.authorId === userId && !seen.has(p.id))
        return {
          items: [...(s.items || []), ...fresh],
          page: page + 1,
          hasMore: data.length === PAGE_SIZE,
          oldest: data[data.length - 1]?.createdAt ?? s.oldest,
          loading: false,
          error: null,
        }
      })
    } catch (error) {
      if (mine !== run.current) return
      setState((s) => ({ ...s, loading: false, error }))
    }
    busy.current = false
  }, [userId, token, page])

  return { ...state, loadMore }
}
