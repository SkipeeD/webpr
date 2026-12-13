import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Privacy · Redshift" };

// TODO before publishing: fill in who runs Redshift and where to reach them. Google's consent
// screen links here, and the GDPR requires both.
const CONTROLLER = "Dunca Daniel, Mihailescu Bogdan, Dragu Orlando";
const CONTACT_EMAIL =
  "daniel.dunca05@e-uvt.ro, orlando.dragu05@e-uvt.ro, bogdan.mihailescu04@e-uvt.ro";
const UPDATED = "10 December 2026";

/** The privacy policy. Keep it true to what the API actually stores: change both together. */
export default function Privacy() {
  return (
    <main className="relative min-h-dvh bg-paper px-4 pt-5 pb-16 text-paper-ink md:px-12">
      <article className="mx-auto flex max-w-170 flex-col gap-7">
        <header className="flex flex-col gap-2 border-b-3 border-double border-paper-ink pb-3">
          <Link
            href="/"
            className="num-sm self-start text-paper-ink underline underline-offset-4 hover:text-paper-accent"
          >
            ← Tonight&apos;s survey
          </Link>
          <h1 className="display-lg m-0 pt-3 [text-shadow:4px_4px_0_var(--accent)]">
            Privacy
          </h1>
          <p className="m-0 pt-2 font-serif text-xl">
            What we keep about you, and why. Short, because we keep very little.
          </p>
          <p className="label m-0 text-paper-label">Last updated {UPDATED}</p>
        </header>

        <Section title="Who we are">
          <p>
            Redshift is a daily trivia game run by {CONTROLLER}, who decides
            what happens to your data. Write to <Mail /> with any question about
            it.
          </p>
        </Section>

        <Section title="What we keep">
          <p>
            <b>When you play.</b> Your answers, the points and tiers they
            earned, how long each one took, your streak and the keepsakes you
            have kept. If you haven&apos;t signed in, this is tied to a random
            player number in a cookie, not to you.
          </p>
          <p>
            <b>When you sign in with Google.</b> Your email address, the ID
            Google gives your account (so we recognise you next time), and the
            name you give your star. We ask Google only for your name, email
            address and profile. We don&apos;t keep your Google name or picture,
            and we never see your Google password.
          </p>
          <p>
            <b>When you stargaze online.</b> Your star name and your answers are
            shared with the other players in that session while it runs.
          </p>
          <p>
            <b>To keep the game running.</b> Our hosting providers keep standard
            server logs, such as IP addresses and browser types, for a short
            time to keep the service secure and working.
          </p>
        </Section>

        <Section title="What we use it for">
          <ul>
            <li>
              Running the game: scoring answers, keeping your streak and your
              keepsakes.
            </li>
            <li>
              Working out rarity. We count how many players gave each answer;
              those counts never say who gave it.
            </li>
            <li>Keeping you signed in on your devices.</li>
            <li>Answering you when you write to us.</li>
          </ul>
          <p>
            We have no ads, sell no data and use no tracking or analytics
            cookies. We process your data because you asked to play and keep
            your progress (to provide the service), and to keep the game secure
            (our legitimate interest).
          </p>
        </Section>

        <Section title="What other players can see">
          <p>
            Your star name and survey distance on leaderboards, and your answers
            to the players in a session you join online. Recaps show how many
            people gave each answer, never who gave it.
          </p>
        </Section>

        <Section title="Cookies">
          <ul>
            <li>
              <b>Session</b>: keeps you signed in, or remembers you as a guest.
              It lasts up to 30 days, and scripts on the page can&apos;t read
              it.
            </li>
            <li>
              <b>Sign-in check</b>: protects the trip to Google and back. It
              lasts a few minutes.
            </li>
          </ul>
          <p>
            Both are needed for the game to work, so we don&apos;t ask for
            consent to them. There are no other cookies.
          </p>
        </Section>

        <Section title="Who handles it for us">
          <ul>
            <li>Vercel, which hosts the website and the game server.</li>
            <li>Neon, which hosts our database, in Frankfurt, Germany.</li>
            <li>Cloudflare, which runs online stargazing sessions.</li>
            <li>Google, when you choose to sign in with it.</li>
          </ul>
          <p>
            Some of these companies may process data outside the EU. When they
            do, they rely on the safeguards the GDPR requires, such as the
            European Commission&apos;s standard contractual clauses.
          </p>
        </Section>

        <Section title="How long we keep it">
          <p>
            Your account and your play history stay until you ask us to delete
            them. Sessions end after 30 days, or when you log out.
          </p>
        </Section>

        <Section title="Your rights">
          <p>
            You can ask for a copy of your data, ask us to correct it or delete
            it, take it elsewhere, or object to how we use it. Write to <Mail />{" "}
            and we will answer within a month. If you think we got something
            wrong, you can also complain to the data protection authority in
            your country.
          </p>
          <p>
            If you are under 16, please ask a parent or guardian before you sign
            in.
          </p>
        </Section>

        <Section title="Changes">
          <p>
            If this policy changes, we will update the date at the top. If a
            change matters, we will tell you in the game before it applies.
          </p>
        </Section>
      </article>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="m-0 font-serif text-2xl font-normal">{title}</h2>
      <div className="body flex flex-col gap-2.5 [&_li]:pl-1 [&_p]:m-0 [&_ul]:m-0 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

function Mail() {
  return (
    <a
      href={`mailto:${CONTACT_EMAIL}`}
      className="text-paper-accent underline underline-offset-4"
    >
      {CONTACT_EMAIL}
    </a>
  );
}
