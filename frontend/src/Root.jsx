import { useState } from 'react'
import App from './App'
import LegalShell from './components/info/LegalShell'
import { INITIAL_ENTRY } from './entry'
import { infoPageFromPath, isLegalPage } from './infoPages'

/**
 * Mo thang mot trang phap ly -> chi dung LegalShell: App chua ton tai nen khong co request nao (ke ca /maintenance).
 * Roi trang phap ly -> App khoi dong nhu mo moi, qua dung cong bao tri. Moi duong dan khac vao thang App.
 */
export default function Root() {
  const [start, setStart] = useState(() =>
    INITIAL_ENTRY === 'info' && isLegalPage(infoPageFromPath()) ? null : { entry: INITIAL_ENTRY })

  return start ? <App start={start} /> : <LegalShell onLeave={setStart} />
}
