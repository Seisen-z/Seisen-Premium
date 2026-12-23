/** A Roblox game thumbnail. The URL is resolved on the server (lib/server/thumbnails.ts). */
export default function ThumbImage({ url, className = '' }: { url?: string; className?: string }) {
  return url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={url} alt="" width={512} height={512} loading="lazy" decoding="async" className={'object-cover ' + className} />
    : <div aria-hidden="true" className={'bg-raised ' + className} />;
}
