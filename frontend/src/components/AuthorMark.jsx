/**
 * Dau chu cai cua tac gia, thay cho anh chan dung (chu du an, LP-05: khong cong khai anh). Hai chu cuoi cua ten: HT.
 * Trang tri - ten day du luon nam ngay ben canh. size: 'hero' = khung lon o /author, 'small' = o chan trang.
 */
export default function AuthorMark({ name, size = 'small' }) {
  const [a, b] = name.split(' ').slice(-2).map((w) => w[0])
  const hero = size === 'hero'
  const [w, h] = hero ? [760, 860] : [84, 84]
  return (
    <svg className={`ft-author-mark is-${size}`} viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
      {hero && (
        <g className="ft-author-mark-pitch">
          <circle cx="380" cy="430" r="296" />
          <circle cx="380" cy="430" r="7" />
          <path d="M0 430H84M676 430H760M190 0V96H570V0M190 860V764H570V860" />
        </g>
      )}
      <text x={w / 2} y={h / 2} dy="0.36em" textAnchor="middle">{a}<tspan>{b}</tspan></text>
    </svg>
  )
}
