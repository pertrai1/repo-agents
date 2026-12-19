# Repo Agents documentation

Start with the requirements for the agent you are working on. These documents describe target behavior and how to verify it; they are not implementation status reports.

| Agent                  | Requirements                                          | Original challenge                                     |
| ---------------------- | ----------------------------------------------------- | ------------------------------------------------------ |
| Pull request reviewer  | [Reviewer requirements](reviewer/requirements.md)     | [Code review challenge](REQUIREMENTS.md)               |
| Open source maintainer | [Maintainer requirements](maintainer/requirements.md) | [Open source maintainer challenge](OS_REQUIREMENTS.md) |

## Working on one agent

- The reviewer owns pull request selection, review guidelines, findings, and GitHub comment publishing. Its local command and GitHub Actions workflow can be developed and tested without running the maintainer.
- The maintainer owns repository Q&A, citations, discovery, and investigation state. Its CLI and Agent2Agent (A2A) service can be developed and tested without a reviewer workflow or pull request fixture.
- Each agent owns its entry points, prompts, configuration, credentials, fixtures, and acceptance checks. A maintainer deployment never receives the reviewer's GitHub comment-writing credentials.
- Share GitHub or model-provider code when both agents need the same behavior. Keep shared code independent of either agent's prompts, output formats, and workflow state. Neither agent should import the other's application logic or call the other to complete its core workflow.

For example, changing the maintainer's A2A task lifecycle should affect only its service and tests. Adding a reviewer severity rule should affect only reviewer behavior and tests. Changes to an adapter used by both agents should be verified against both sets of consumers.
