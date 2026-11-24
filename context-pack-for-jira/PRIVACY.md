# Privacy Policy: Context Pack for Jira

_Last updated: 24 November 2026_

Context Pack for Jira ("the app") is made by **Ahmed Farouk** ("we"). This policy explains what data the app processes and what happens to it. In short: **the app runs entirely on Atlassian's Forge platform, stores nothing outside your Atlassian site, sends no data to us or to any third party, and contains no AI model.**

## What the app reads
When a person in your organisation uses the app, the app reads data **as that person**, with that person's Jira and Confluence permissions. It reads:
- Jira issues: summary, description, status, priority, assignee, reporter, labels, components, versions, parent, subtasks, links, comments and remote links.
- Confluence pages that are linked from an issue.
- Atlassian Teamwork Graph data about an issue: linked pull requests, branches, commits, builds, deployments, goals, and related issues.
- The display name and account ID of the signed-in user, when that user verifies an acceptance criterion.

The app reads this data only to answer the request being made. That request is either opening the issue panel, or a tool call from the user's own AI agent through the Atlassian MCP server or Rovo.

## What the app writes
Only in your Jira site, and only when a user or their agent asks it to:
- **Progress comments** on an issue (from the `post-progress-update` tool).
- **Issue transitions** (from the `transition-issue` tool, never closing without explicit confirmation).
- **Follow-up issues** (from the `create-follow-up-issue` tool).
- **Verification records:** a Jira issue property (`context-pack.verifications`). It holds, for each verified criterion, the verifier's display name, Atlassian account ID and a timestamp, sealed with a signature.

## What the app does NOT do
- It does not send any data outside Atlassian. The app declares no external network access (egress).
- It does not store data in any database run by us. We cannot see your data.
- It does not run or call any large language model. The AI agent you connect (for example Claude Code, Cursor or Rovo) is chosen and controlled by you, under that provider's terms.
- It does not use cookies, analytics or tracking.
- It does not sell, share or rent personal data.

## Where data is processed
All processing happens on Atlassian's Forge platform, in the data residency region of your Atlassian site. Atlassian's own privacy policy applies to the platform: https://www.atlassian.com/legal/privacy-policy. Forge keeps function logs for operating the app. Those logs contain technical errors, not issue content, and Atlassian deletes them on its standard schedule.

## Retention and deletion
Comments, issues and issue properties the app writes are ordinary Jira data. They stay until you delete them, and are deleted with the issue. When you uninstall the app, it stops reading and writing data immediately. Verification records stay on the issues as issue properties until you delete the issues, or remove the properties with the Jira REST API.

## Your rights
Because we hold no personal data, requests about personal data in your Jira site (access, correction, deletion) go to your Atlassian site administrator or to Atlassian. If you have a question about this policy, open an issue at https://github.com/Farouk1901/ticket-context-pack-skill/issues.

## Changes
If this policy changes, we will update the date above and describe the change on the Marketplace listing.
