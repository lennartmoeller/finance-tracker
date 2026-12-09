import { z } from "zod";
import type { Price } from "@finance-tracker/shared/contract";

const rpc = "https://www.ls-x.de/_rpc/json";

const searchResult = z.array(
  z.object({ isin: z.string(), instrumentId: z.int() }),
);

export const history = z
  .object({
    series: z.object({
      history: z.object({
        data: z.array(z.tuple([z.int(), z.number().nullable()])),
      }),
    }),
  })
  .transform(({ series }): Omit<Price, "isin">[] =>
    series.history.data.flatMap(([milliseconds, price]) => {
      // LS Exchange stamps each trading day at 00:00 UTC, and its series holds the odd Saturday.
      const date = Temporal.Instant.fromEpochMilliseconds(milliseconds)
        .toZonedDateTimeISO("UTC")
        .toPlainDate();
      if (price === null || date.dayOfWeek > 5) return [];
      // LS Exchange's JSON carries binary floating-point noise, so 31.38 arrives as 31.380000000000003.
      return [
        { date: date.toString(), price: String(Number(price.toPrecision(12))) },
      ];
    }),
  );

async function get<T>(path: string, schema: z.ZodType<T>) {
  const response = await fetch(`${rpc}/${path}`, {
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok)
    throw new Error(`LS Exchange answered ${response.status.toString()}.`);
  return schema.parse(await response.json());
}

export async function fetchPrices(isin: string, from: string) {
  const instrument = (
    await get(`.lstc/instrument/search/main?q=${isin}`, searchResult)
  ).find((hit) => hit.isin === isin);
  if (!instrument)
    throw new Error("LS Exchange finds no security by this ISIN.");
  // The site's market 2 is LS Exchange; its default, 1, is Lang & Schwarz's TradeCenter.
  const prices = await get(
    `instrument/chart/dataForInstrument?instrumentId=${instrument.instrumentId.toString()}&marketId=2&series=history`,
    history,
  );
  if (!prices.length)
    throw new Error("LS Exchange lists no prices for this security.");
  return prices.filter(({ date }) => date >= from);
}
