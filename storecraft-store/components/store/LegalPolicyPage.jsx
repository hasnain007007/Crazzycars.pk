import Link from "next/link";
import { PageJsonLd } from "@/components/seo/PageJsonLd";

export function LegalPolicyPage({ title, intro, sections = [], relatedLinks = [], path = "" }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-16">
      {path ? <PageJsonLd path={path} name={title} description={intro} /> : null}
      <nav className="mb-6 text-sm text-zinc-500">
        <Link href="/" className="hover:text-zinc-800">
          Home
        </Link>
        <span className="px-2">/</span>
        <span>{title}</span>
      </nav>
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 md:text-3xl">{title}</h1>
      {intro ? <p className="mt-4 text-zinc-600 leading-relaxed">{intro}</p> : null}
      <div className="mt-10 space-y-8">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold text-zinc-900">{section.heading}</h2>
            {section.paragraphs?.map((p) => (
              <p key={p} className="mt-2 text-zinc-700 leading-relaxed">
                {p}
              </p>
            ))}
            {section.list?.length ? (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-zinc-700">
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
      {relatedLinks.length ? (
        <p className="mt-10 text-zinc-700 leading-relaxed">
          Related reading:{" "}
          {relatedLinks.map((l, i) => (
            <span key={l.href}>
              {i > 0 ? " · " : null}
              <Link href={l.href} className="font-semibold text-[var(--brand-primary,#b91c1c)]">
                {l.title}
              </Link>
            </span>
          ))}
          .
        </p>
      ) : null}
      <p className="mt-12 text-sm text-zinc-500">
        Questions?{" "}
        <Link href="/contact" className="font-semibold text-[var(--brand-primary,#b91c1c)]">
          Contact us
        </Link>{" "}
        or message WhatsApp.
      </p>
    </article>
  );
}
