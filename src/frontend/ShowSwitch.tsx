export function ShowSwitch({
  choices,
  value,
}: {
  choices: [href: string, label: string][];
  value: string;
}) {
  return (
    <nav className="show-switch" aria-label="Show">
      {choices.map(([href, label]) => (
        <a key={href} href={href} aria-current={href === value || undefined}>
          {label}
        </a>
      ))}
    </nav>
  );
}
