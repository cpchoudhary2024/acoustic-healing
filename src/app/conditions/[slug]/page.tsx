import type { Metadata } from "next";
import { TopicPage } from "@/components/TopicPages";
import { taxonomy } from "@/domain/registry";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => taxonomy.conditions.map((e) => ({ slug: e.slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const e = taxonomy.conditions.find((x) => x.slug === slug);
  return { title: e ? `Sound and ${e.label.toLowerCase()}: what evidence supports` : "Not found" };
}
export default async function Page({ params }: P) {
  const { slug } = await params;
  return <TopicPage entry={taxonomy.conditions.find((e) => e.slug === slug)} kind="condition" backHref="/conditions" backLabel="All conditions" />;
}
