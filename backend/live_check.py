"""Opt-in provider verification on fixed fictional prompts only."""

import asyncio
import time

from app.api.guide import Ask
from app.core.config import Settings
from app.services.guide import workflow


async def main():
    cfg = Settings()
    if cfg.provider != "groq" or not cfg.llm_key.get_secret_value():
        raise SystemExit("Groq unavailable")
    for q in [
        "What skills are required to become a Data Scientist?",
        "Build a four week learning roadmap for a Web Developer studying React and JavaScript. Include milestones and explain prerequisites using graph relationships.",
        "Write short SQL study notes with a join diagram in plain text and two MCQs with explanations.",
        "Draft a cover letter outline for a Data Scientist using placeholders for all personal details.",
    ]:
        import sys

        if "--roadmap" in sys.argv and "roadmap" not in q:
            continue
        t = time.perf_counter()
        r = await workflow(
            Ask(question=q, remote=True, agent="roadmap" in q), [], [], None, cfg
        )
        print(
            r["status"],
            round(time.perf_counter() - t, 2),
            r["citations"],
            [
                (e["tool"], e["result"])
                for e in r["events"]
                if e["agent"] == "Manager" or e["tool"] == "Specialist handoff"
            ],
            flush=True,
        )
        if r["provider"] == "Local evidence" and r["status"] in (
            "Network unavailable",
            "Provider authentication failed",
            "Rate limited — retry later",
        ):
            break
        if r["provider"] != "Local evidence":
            print(r["answer"][:400].encode("ascii", "replace").decode(), flush=True)
        await asyncio.sleep(7)


if __name__ == "__main__":
    asyncio.run(main())
