import { expect, test } from "vitest";
import { history } from "./ls-exchange.ts";

const at = (instant: string) =>
  Temporal.Instant.from(instant).epochMilliseconds;

test("an LS Exchange history becomes one decimal close per weekday", () => {
  expect(
    history.parse({
      series: {
        history: {
          data: [
            [0, null],
            [at("2026-12-04T00:00:00Z"), 31.380000000000003],
            [at("2026-12-05T00:00:00Z"), 31.5],
            [at("2026-12-07T00:00:00Z"), 118.2925],
          ],
        },
      },
    }),
  ).toEqual([
    { date: "2026-12-04", price: "31.38" },
    { date: "2026-12-07", price: "118.2925" },
  ]);
});
