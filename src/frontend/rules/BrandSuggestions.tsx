import { useState } from "react";
import { EyeOff, Lightbulb, Plus } from "lucide-react";
import type {
  Brand,
  DismissedBrandSuggestion,
} from "@finance-tracker/shared/contract";
import { errorMessage } from "@finance-tracker/shared/error-message";
import { AccountName } from "../AccountName.tsx";
import type { Api, Change, Data } from "../App.tsx";
import {
  brandSuggestions,
  filtersOf,
  ruleOf,
  type BrandSuggestion,
} from "../brand-suggestions.ts";
import { formatCount } from "../format.ts";
import { Intro } from "../Intro.tsx";
import { Logo } from "../Logo.tsx";
import { Panel } from "../Panel.tsx";
import { PatternText } from "../PatternInput.tsx";
import { href, type Route } from "../route.ts";
import { TransactionsLink, transactionsHref } from "../TransactionsLink.tsx";
import { byName, type Editing } from "./RuleList.tsx";

const dismissalOf = ({
  pattern,
}: BrandSuggestion): DismissedBrandSuggestion => ({
  counterpartyPattern: pattern,
});

export function BrandSuggestions({
  route,
  data,
  editing,
  onEdit,
  onChange,
}: {
  route: Extract<Route, { view: "rules" }>;
  data: Data;
  editing: Editing;
  onEdit: (editing: Editing) => void;
  onChange: Change;
}) {
  const dismissed = route.show === "dismissed";
  const shown = brandSuggestions(
    data.transactions,
    data.dismissedBrandSuggestions,
  ).filter((suggestion) => suggestion.dismissed === dismissed);
  const opened = editing
    ? undefined
    : shown.find(({ pattern }) => pattern === route.brandSuggestion);
  const close = () => {
    navigation.navigate(href({ ...route, brandSuggestion: null }));
  };

  return (
    <>
      {shown.length ? (
        <div className="scroll owners suggestions">
          {shown.map((suggestion) => (
            <div key={suggestion.pattern} className="owner">
              <a
                className="brand-suggestion stretched"
                href={href({ ...route, brandSuggestion: suggestion.pattern })}
                aria-current={suggestion === opened || undefined}
                onClick={() => {
                  onEdit(undefined);
                }}
              >
                {suggestion.name}
              </a>
              <span className="owner-count">
                {formatCount(suggestion.transactions.length)}
              </span>
              <TransactionsLink
                filters={filtersOf(suggestion)}
                className="icon-button"
              />
            </div>
          ))}
        </div>
      ) : dismissed ? (
        <Intro
          icon={<EyeOff />}
          title="No dismissed brand suggestions"
          text="A brand suggestion dismissed in its panel is listed here, to take back with Undo."
        />
      ) : (
        <Intro
          icon={<Lightbulb />}
          title="No brand suggestions"
          text="Every counterparty whose cash transactions have no brand is suggested here, to add to a brand."
        />
      )}
      {opened && (
        <BrandSuggestionPanel
          key={opened.pattern}
          suggestion={opened}
          data={data}
          onNewBrand={(name) => {
            close();
            onEdit({ name, rules: [ruleOf(opened)] });
          }}
          onChange={onChange}
          onClose={close}
        />
      )}
    </>
  );
}

function BrandSuggestionPanel({
  suggestion,
  data,
  onNewBrand,
  onChange,
  onClose,
}: {
  suggestion: BrandSuggestion;
  data: Data;
  onNewBrand: (name: string) => void;
  onChange: Change;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string>();
  const count = suggestion.transactions.length;
  const accountIds = new Set(
    suggestion.transactions.map(({ accountId }) => accountId),
  );
  const save = (action: string, call: (api: Api) => Promise<unknown>) => {
    setPending(action);
    setError("");
    onChange(call).then(onClose, (failure: unknown) => {
      setPending(undefined);
      setError(errorMessage(failure));
    });
  };
  const add = ({ id, name, domain, rules }: Brand) => {
    save(`brand-${String(id)}`, (api) =>
      api.brand.update({
        id,
        name,
        domain,
        rules: [...rules, ruleOf(suggestion)],
      }),
    );
  };
  const name = typed.trim();
  const shown = data.brands
    .filter((brand) => brand.name.toLowerCase().includes(name.toLowerCase()))
    .toSorted(byName);
  const taken = shown.some(
    (brand) => brand.name.toLowerCase() === name.toLowerCase(),
  );

  return (
    <Panel
      label="Brand suggestion"
      head={
        <div className="panel-title">
          <div className="panel-name">Brand suggestion</div>
          <div className="panel-subtitle">
            <a href={transactionsHref(filtersOf(suggestion))}>
              {formatCount(count)}{" "}
              {count === 1 ? "transaction" : "transactions"}
            </a>
          </div>
        </div>
      }
      onClose={onClose}
    >
      <dl className="fields">
        <div>
          <dt>Counterparty</dt>
          <dd>
            <code>
              <PatternText value={suggestion.pattern} />
            </code>
          </dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>
            {data.accounts
              .filter(({ id }) => accountIds.has(id))
              .map((account) => (
                <AccountName key={account.id} account={account} />
              ))}
          </dd>
        </div>
      </dl>
      {suggestion.dismissed ? (
        <section className="panel-section">
          <h3>Brand</h3>
          <p>
            You dismissed this brand suggestion, so nothing is added from it.
          </p>
          <div className="panel-actions">
            <button
              type="button"
              className="button secondary"
              disabled={pending !== undefined}
              onClick={() => {
                save("undo", (api) =>
                  api.dismissedBrandSuggestion.remove(dismissalOf(suggestion)),
                );
              }}
            >
              {pending === "undo" ? "Undoing…" : "Undo"}
            </button>
          </div>
          {error && <p className="field-message invalid">{error}</p>}
        </section>
      ) : (
        <>
          <section className="panel-section">
            <h3>Add to a brand</h3>
            <input
              className="input"
              autoFocus
              autoComplete="off"
              spellCheck={false}
              placeholder="Brand name"
              aria-label="Brand name"
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
            />
            <div className="brand-options">
              {shown.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  className="named"
                  disabled={pending !== undefined}
                  onClick={() => {
                    add(brand);
                  }}
                >
                  <Logo src={brand.logo} name={brand.name} />
                  <span>{brand.name}</span>
                  {pending === `brand-${String(brand.id)}` && (
                    <span className="pending">Adding…</span>
                  )}
                </button>
              ))}
              {name && !taken && (
                <button
                  type="button"
                  className="named"
                  disabled={pending !== undefined}
                  onClick={() => {
                    onNewBrand(name);
                  }}
                >
                  <Plus />
                  <span>Create brand “{name}”…</span>
                </button>
              )}
            </div>
            {error && <p className="field-message invalid">{error}</p>}
          </section>
          <div className="edit-removal">
            <button
              type="button"
              className="button ghost"
              disabled={pending !== undefined}
              onClick={() => {
                save("dismiss", (api) =>
                  api.dismissedBrandSuggestion.create(dismissalOf(suggestion)),
                );
              }}
            >
              <EyeOff />
              {pending === "dismiss" ? "Dismissing…" : "Dismiss"}
            </button>
          </div>
        </>
      )}
    </Panel>
  );
}
