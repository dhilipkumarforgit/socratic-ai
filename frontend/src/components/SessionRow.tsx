import { Link } from "@tanstack/react-router";
import { ChevronRight, Lightbulb } from "lucide-react";
import { MODES } from "@/lib/options";
import type { Session } from "@/lib/store";

export function SessionRow({ session }: { session: Session }) {
  const modeLabel = session.mode === "free" ? "Free Chat" : (MODES.find((m) => m.id === session.mode)?.label ?? session.mode);
  const hasScore = typeof session.understandingScore === "number" && session.understandingScore > 0;
  const weakCount = session.weakConcepts?.length ?? 0;

  return (
    <li>
      <Link
        to="/chat"
        search={{ id: session.id }}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 transition hover:border-sky/50"
      >
        <div className="min-w-0">
          <p className="truncate font-semibold">{session.topic || session.question}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span>{session.subject}</span>
            <span>·</span>
            <span>{modeLabel}</span>
            <span>·</span>
            <span className={session.completed ? "text-cyan" : ""}>{session.completed ? "Completed" : "In progress"}</span>
            {hasScore && (
              <>
                <span>·</span>
                <span className="font-medium text-sky">{session.understandingScore}% mastery</span>
              </>
            )}
            {(session.hintsUsed ?? 0) > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <Lightbulb className="size-3 text-cyan" />
                {session.hintsUsed}
              </span>
            )}
            {weakCount > 0 && (
              <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">
                {weakCount} to revise
              </span>
            )}
          </p>
        </div>
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
    </li>
  );
}
