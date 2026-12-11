import type { Pool } from "pg";

type Identifier = { domain: string } | { isin: string };

const logoRoute = "/logos/";
const logoPath = new RegExp(`^${logoRoute}(\\d+)(/dark)?$`);
// Logo.dev's free plan allows 5 concurrent API requests.
const concurrentRequests = 5;
const timeout = 5000;

// The paths of a joined logos row's light and dark image, null while it holds none.
export const logoPaths = (logos: string) =>
  `case when ${logos}.image is not null then json_build_object('light', '${logoRoute}' || ${logos}.id, 'dark', '${logoRoute}' || ${logos}.id || '/dark') end`;

export function requestedLogo(url = "") {
  const match = logoPath.exec(url);
  return match && { id: Number(match[1]), dark: match[2] !== undefined };
}

export const storedLogo = async (
  db: Pool,
  { id, dark }: { id: number; dark: boolean },
) =>
  (
    await db.query<{ image: Buffer | null }>(
      "select case when $2 then dark_image else image end as image from logos where id = $1",
      [id, dark],
    )
  ).rows[0]?.image ?? undefined;

async function download(identifier: Identifier, secretKey: string) {
  const lookup = await fetch(
    `https://api.logo.dev/v2/brands/logo?${new URLSearchParams(identifier).toString()}`,
    {
      headers: { authorization: `Bearer ${secretKey}` },
      signal: AbortSignal.timeout(timeout),
    },
  );
  if (lookup.status === 404)
    return { ...identifier, image: null, darkImage: null };
  if (lookup.status !== 200)
    throw new Error(`Logo.dev answered ${lookup.status.toString()}.`);
  const { data } = (await lookup.json()) as { data: { url: string } };
  // Logo.dev's dark theme lightens a dark logo on a transparent background, so it stays visible in the dark theme.
  const png = async (theme: "light" | "dark") => {
    const url = new URL(data.url);
    url.searchParams.set("format", "png");
    url.searchParams.set("size", "256");
    url.searchParams.set("theme", theme);
    const image = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    if (!image.ok)
      throw new Error(`The logo download answered ${image.status.toString()}.`);
    return Buffer.from(await image.arrayBuffer()).toString("base64");
  };
  return {
    ...identifier,
    image: await png("light"),
    darkImage: await png("dark"),
  };
}

async function fetchMissing(db: Pool, secretKey: string) {
  const missing = (
    await db.query<{ identifier: Identifier }>(
      `select json_build_object('domain', domain) as identifier from brands
      where not exists (select from logos where logos.domain = brands.domain)
      union all
      select json_build_object('isin', isin) from securities
      where not exists (select from logos where logos.isin = securities.isin)`,
    )
  ).rows.map(({ identifier }) => identifier);
  for (let start = 0; start < missing.length; start += concurrentRequests) {
    const batch = missing.slice(start, start + concurrentRequests);
    const results = await Promise.allSettled(
      batch.map((identifier) => download(identifier, secretKey)),
    );
    const fetched = results.flatMap((result, index) => {
      if (result.status === "fulfilled") return [result.value];
      console.warn(
        `No logo stored for ${Object.values(batch[index] ?? {}).join()}, retried on the next read:`,
        result.reason,
      );
      return [];
    });
    await db.query(
      `insert into logos (domain, isin, image, dark_image)
      select domain, isin, decode(image, 'base64'), decode("darkImage", 'base64')
      from jsonb_to_recordset($1::jsonb) as logo(domain text, isin text, image text, "darkImage" text)
      on conflict do nothing`,
      [JSON.stringify(fetched)],
    );
  }
}

let fetching: Promise<void> | undefined;

// A read starts the fetch and answers without waiting, since Logo.dev can take seconds or answer that a logo is not ready yet; the next read shows what it stored.
// Concurrent reads share one run, so together they stay within Logo.dev's limit.
export function fetchMissingLogos(db: Pool, secretKey: string) {
  fetching ??= fetchMissing(db, secretKey)
    .catch((error: unknown) => {
      console.warn(
        "Fetching the missing logos failed, retried on the next read:",
        error,
      );
    })
    .finally(() => {
      fetching = undefined;
    });
}
