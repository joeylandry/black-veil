import { IconDoc, IconPhoto, IconPlan } from "@/components/icons";

export function DocTypeIcon({ type, size = 18 }: { type: string; size?: number }) {
  if (/photo/i.test(type)) return <IconPhoto size={size} />;
  if (/plan/i.test(type)) return <IconPlan size={size} />;
  return <IconDoc size={size} />;
}
