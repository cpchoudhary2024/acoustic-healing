import type { Metadata } from "next";
import { TopicPage } from "@/components/TopicPages";
import { taxonomy } from "@/domain/registry";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => taxonomy.modalities.map((e) => ({ slug: e.slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const e = taxonomy.modalities.find((x) => x.slug === slug);
  return { title: e ? `${e.label}: uses and evidence` : "Not found" };
}
export default async function Page({ params }: P) {
  const { slug } = await params;
  return <TopicPage entry={taxonomy.modalities.find((e) => e.slug === slug)} kind="sound" backHref="/sounds" backLabel="All sounds" />;
}
