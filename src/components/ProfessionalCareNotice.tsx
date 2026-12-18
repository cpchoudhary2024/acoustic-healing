/**
 * Generic care signpost. Condition-specific red-flag wording requires clinician
 * review and is not published until approved.
 */
export function ProfessionalCareNotice() {
  return (
    <section className="notice notice-safety" aria-labelledby="care-h">
      <h2 id="care-h">When to talk to a professional</h2>
      <p>
        Sound is not a substitute for medical, hearing, mental health or rehabilitation care. If a symptom is new, changes quickly or worries you, contact a healthcare professional. In an emergency, contact your local emergency number.
      </p>
    </section>
  );
}
