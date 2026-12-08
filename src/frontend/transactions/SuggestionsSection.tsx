import type { Data } from "../App.tsx";
import { byId } from "../by-id.ts";
import { clusters, filtersOf, ruleOf } from "../clusters.ts";
import { cashFromStart } from "../figures.ts";
import { formatCount } from "../format.ts";
import { href } from "../route.ts";
import { RuleChip } from "../RuleChip.tsx";
import { transactionsHref } from "../TransactionsLink.tsx";

export function SuggestionsSection({ id, data }: { id: number; data: Data }) {
  const cluster = clusters(
    cashFromStart(data.transactions, data.settings.transactionsStart),
    data.dismissedClusters,
  ).find(
    ({ dismissed, transactions }) =>
      !dismissed && transactions.some((transaction) => transaction.id === id),
  );
  return (
    <section className="panel-section">
      <h3>Suggestions</h3>
      {cluster ? (
        <div className="suggestion">
          <RuleChip rule={ruleOf(cluster)} brands={byId(data.brands)} />
          <span className="suggestion-count">
            {formatCount(cluster.transactions.length)}
          </span>
          <div className="suggestion-links">
            <a href={transactionsHref(filtersOf(cluster))}>
              List its transactions
            </a>
            <a
              href={href({
                view: "rules",
                tab: "brands",
                show: "suggestions",
                cluster: cluster.pattern,
              })}
            >
              Open the cluster
            </a>
          </div>
        </div>
      ) : (
        <p>No suggestion holds this transaction.</p>
      )}
    </section>
  );
}
