export function Availability({ available }: { available: boolean }) {
  return available ? (
    <span className="flex items-center gap-2 font-bold text-open">
      <span className="size-3 rounded-full bg-open" aria-hidden="true" />
      Open
    </span>
  ) : (
    <span className="flex items-center gap-2 font-bold text-ink-soft">
      <span className="size-3 rounded-full border-2 border-ink-soft" aria-hidden="true" />
      Taken
    </span>
  );
}
