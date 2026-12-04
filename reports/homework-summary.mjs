export function homeworkSummary(catalog) {
  const active = catalog.assignments.find(item => item.id === catalog.current);
  if (!active) throw new Error('Current homework is missing from the catalog');
  return {
    number: active.number,
    title: active.title,
    shortTitle: active.shortTitle ?? active.title,
    duration: active.duration,
  };
}
