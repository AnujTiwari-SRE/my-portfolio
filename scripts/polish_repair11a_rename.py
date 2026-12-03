#!/usr/bin/env python3
"""Repair 11a: rename Copilot -> ChatGPT (display name only; the icon is the
ChatGPT icon). The internal id stays 'copilot' (route, DOCK_ICONS,
AG_PINNED, the popover element) so nothing else moves."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:90]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

P = "js/app.js"
patch(P, "['Copilot','copilot']];", "['ChatGPT','copilot']];")
patch(P, "['Copilot','copilot','copilot']", "['ChatGPT','copilot','copilot']")
patch(P, "['Copilot','copilot'],['Action Center','control']", "['ChatGPT','copilot'],['Action Center','control']")
patch(P,
  "  ask:'ask \"<question>\" — asks Copilot about Anuj\\u2019s projects, experience and skills. Answers come only from the portfolio data.',",
  "  ask:'ask \"<question>\" — asks ChatGPT about Anuj\\u2019s projects, experience and skills. Answers come only from the portfolio data.',")
patch(P,
  "    return 'I am Copilot inside Ciago OS — the portfolio desktop of '",
  "    return 'I am ChatGPT inside Ciago OS — the portfolio desktop of '")
patch(P, "<b>Copilot</b>", "<b>ChatGPT</b>")
patch(P, "aria-label=\"Close Copilot\"", "aria-label=\"Close ChatGPT\"")
patch(P, "Hi, I\\u2019m Copilot. Ask me anything about Anuj\\u2019s work", "Hi, I\\u2019m ChatGPT. Ask me anything about Anuj\\u2019s work")
patch(P, "placeholder=\"Ask Copilot…\" aria-label=\"Ask Copilot\"", "placeholder=\"Ask ChatGPT…\" aria-label=\"Ask ChatGPT\"")
print("polish_repair11a_rename: ok")
