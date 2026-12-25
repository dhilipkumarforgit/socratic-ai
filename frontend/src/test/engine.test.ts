import { describe, expect, it } from "vitest";
import { classify, requestHint, respond, startSession } from "@/lib/engine";
import { detectSubject, TOPICS } from "@/lib/topics";

const start = (level: "beginner" | "intermediate" | "advanced" = "beginner", question = "How do variables work in C?") =>
  startSession({ question, level, lang: "en", mode: "learn" });

describe("Socratic engine", () => {
  it("asks one guiding question instead of the answer", () => {
    const { messages, state } = start();
    expect(messages).toHaveLength(1);
    expect(state.topic.id).toBe("c-variables");
  });
  it("progresses on a correct answer", () => {
    const { state } = start();
    expect(respond(state, "a place to store data").state.stepIdx).toBe(1);
  });
  it("gives a small hint, then an easier question, then explains (beginner)", () => {
    const s0 = start().state;
    const r1 = respond(s0, "a banana");
    expect(r1.messages[0]?.kind).toBe("hint");
    const r2 = respond(r1.state, "still banana");
    expect(r2.messages[0]?.kind).toBe("question");
    expect(r2.messages[0]?.text).toContain(s0.topic.steps[0]!.simple!.q);
    expect(r2.state.stepIdx).toBe(0);
    const r3 = respond(r2.state, "banana again");
    expect(r3.messages[0]?.kind).toBe("explain");
    expect(r3.state.stepIdx).toBe(1);
  });
  it("accepts the easy answer once the question was simplified", () => {
    let s = start().state;
    s = respond(s, "a banana").state;
    s = respond(s, "a banana").state;
    expect(respond(s, "yes").state.stepIdx).toBe(1);
  });
  it("a second hint request simplifies the question", () => {
    const r1 = requestHint(start().state);
    expect(r1.messages[0]?.kind).toBe("hint");
    expect(requestHint(r1.state).state.simplified).toBe(true);
  });
  it("explains directly when the student asks", () => {
    const r = respond(start().state, "just explain it please");
    expect(r.messages[0]?.kind).toBe("explain");
  });
  it("flags empty/unclear responses", () => {
    const step = start().state.topic.steps[0]!;
    expect(classify("???", step)).toBe("unclear");
  });
  it("never starts a beginner on a harder-level question and raises the level one step at a time", () => {
    let s = start().state;
    expect(s.topic.steps[0]?.min).toBeUndefined();
    s = respond(s, "store data").state;
    expect(s.level).toBe("beginner");
    s = respond(s, "to find the right one").state;
    expect(s.level).toBe("intermediate");
  });
  it("orders every topic from easy to hard", () => {
    const rank = { beginner: 0, intermediate: 1, advanced: 2 };
    for (const tp of TOPICS) {
      const ranks = tp.steps.map((st) => rank[st.min ?? "beginner"]);
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
      expect(ranks[0]).toBe(0);
    }
  });
  it("ends with a summary after the last step", () => {
    let s = start().state;
    for (const a of ["store data", "to find the right one", "whole number", "float", "decimal is lost"]) s = respond(s, a).state;
    expect(s.done).toBe(true);
  });
  it("works out the subject from the question, with no subject picked", () => {
    expect(detectSubject("What is photosynthesis?")).toBe("Biology");
    expect(detectSubject("How do I solve this equation?")).toBe("Mathematics");
    expect(detectSubject("What is gravity?")).toBe("Physics");
    expect(start("beginner", "What is a volcano?").state.topic.subject).toBe("General Learning");
  });
});
