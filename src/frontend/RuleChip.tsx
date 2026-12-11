import { Fragment } from "react";
import type { Brand, RuleInput } from "@finance-tracker/shared/contract";
import { Logo } from "./Logo.tsx";
import { PatternText } from "./PatternInput.tsx";

export function RuleChip({
  rule,
  brands,
}: {
  rule: RuleInput;
  brands: Map<number | null, Brand>;
}) {
  const brand = brands.get(rule.requiredBrandId);
  const conditions = [
    brand && (
      <>
        <Logo urls={brand.logo} name={brand.name} />
        {brand.name}
      </>
    ),
    rule.counterpartyPattern !== null && (
      <>
        <i>counterparty</i>{" "}
        <code>
          <PatternText value={rule.counterpartyPattern} />
        </code>
      </>
    ),
    rule.descriptionPattern !== null && (
      <>
        <i>description</i>{" "}
        <code>
          <PatternText value={rule.descriptionPattern} />
        </code>
      </>
    ),
  ].filter(Boolean);
  return (
    <span className="rule-chip">
      {conditions.map((condition, index) => (
        <Fragment key={index}>
          {index > 0 && <span className="and">·</span>}
          {condition}
        </Fragment>
      ))}
    </span>
  );
}
