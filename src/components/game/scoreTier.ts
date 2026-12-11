export function scoreTier(score: number) {
  if (score >= 4800) return { label: "Pinpoint!", tone: "text-cyan" };
  if (score >= 4000) return { label: "Incredible guess", tone: "text-success" };
  if (score >= 3000) return { label: "Great guess", tone: "text-success" };
  if (score >= 1800) return { label: "Not bad", tone: "text-warning" };
  if (score >= 600) return { label: "In the neighbourhood…", tone: "text-warning" };
  return { label: "Way off this time", tone: "text-danger" };
}
