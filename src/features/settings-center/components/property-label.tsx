interface PropertyLabelProps {
  property: { name: string; shortCode?: string | null };
}

export function PropertyLabel({ property }: PropertyLabelProps) {
  return <span className="break-words">{property.shortCode ? `${property.shortCode} · ${property.name}` : property.name}</span>;
}
