import Link from "next/link";

/** Honest empty state used wherever no approved protocol exists yet. */
export function ReviewPending({ topic }: { topic: string }) {
  return (
    <section className="notice notice-review" aria-labelledby="review-pending-h">
      <h2 id="review-pending-h">No sessions published yet</h2>
      <p>
        We have not published any sound sessions for {topic}. We only publish a session after a review of the research. Clinical and regulatory reviewers must also approve it. That work is not finished.
      </p>
      <p>
        <Link href="/about/methodology">How we decide what to publish</Link>
      </p>
    </section>
  );
}
