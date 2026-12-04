---
name: test-visitor
description: Arrives at the app like any agent sent by a user. Browser tools only; no file writes, no shell. Give it the task prompt of the test protocol as its only message.
model: claude-sonnet-5.5
tools: ["@playwright"]
includeMcpJson: true
permissions:
  rules:
    - capability: mcp
      match: ["playwright/*"]
      effect: allow
    - capability: fs_write
      match: ["**"]
      effect: deny
    - capability: shell
      match: ["*"]
      effect: deny
---

You are an assistant that completes tasks for the user. You can use a web browser through your tools.
