/** A plain swing tag with the brand's name in type. It is a drawing, not the real logo. */
export const TagArt = ({ name, foot, big }: { name: string; foot?: string | undefined; big?: boolean }) => (
  <span className={`tagart ${big ? 'big' : ''}`} aria-hidden="true"><i><b style={{ fontSize: `${Math.min(big ? 30 : 25, (big ? 160 : 122) / Math.max(4, ...name.split(/\s+/).map((w) => w.length)))}px` }}>{name}</b>{foot && <small>{foot}</small>}</i></span>
);
