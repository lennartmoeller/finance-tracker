import type { LogoUrls } from "@finance-tracker/shared/contract";

export function Logo({
  urls,
  name,
}: {
  urls: LogoUrls | null;
  name: string | null;
}) {
  return urls ? (
    <picture>
      <source srcSet={urls.dark} media="(prefers-color-scheme: dark)" />
      <img className="logo" src={urls.light} alt="" />
    </picture>
  ) : (
    <span className="logo letter">
      {name?.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase()}
    </span>
  );
}
