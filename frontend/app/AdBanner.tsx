export function AdBanner() {
  const id = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  return id ? (
    <aside
      aria-label="Advertisement"
      className="grid place-items-center h-[90px] bg-white rounded-xl mt-6"
    >
      <ins className="adsbygoogle" data-ad-client={id}>
        Advertisement
      </ins>
    </aside>
  ) : null;
}
