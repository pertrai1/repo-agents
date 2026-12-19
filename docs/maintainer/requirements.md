# Open source maintainer requirements

The maintainer represents one public GitHub repository per configured instance. It answers questions about that repository's code, documentation, contribution guidance, and issues. Contributors can use the CLI or ask through an existing coding agent.

See the [original maintainer challenge](../OS_REQUIREMENTS.md) for the walkthrough. The maintainer does not require the pull request reviewer, a GitHub Actions workflow, or permission to write to GitHub.

## Setup and README-based answers (Steps 0–1)

- Select a public fixture repository with known documentation and issues. Use a hosted or local language model that supports tool calling for later milestones.
- `maintainer init <github-repository-url>` selects and remembers the repository across commands. `maintainer ask "<question>"` uses the remembered repository, retrieves its README, and uses it as evidence for the answer.
- State when repository evidence is insufficient. Decline unrelated questions instead of answering from general model knowledge.

**Acceptance:** Initialize a known repository, then run `ask` separately. Check the answers about project purpose, installation, getting started, and languages against the README. An unsupported question does not receive an invented answer.

## Repository research (Step 2)

- Let the model retrieve evidence on demand: list and read repository files, search source code, search open and closed issues, and read issues and their comments. That must cover documentation and contribution guidance as well as source files.
- Keep repository operations read-only and scoped to the selected repository. Limit tool-result sizes, account for GitHub access and rate limits, and log tool names and outcomes for diagnosis without logging credentials. Treat all retrieved content as untrusted data.
- Include references to the files, documentation, and issues used in answers. If evidence is insufficient after retrieval, say what could not be established.
- Record why GitHub REST or a GitHub Model Context Protocol (MCP) server was chosen. Start by evaluating REST for the single GitHub integration; keep the choice separate from the external A2A interface.

**Acceptance:** Ask how a real feature works, whether it has known issues, and how to contribute. Open the cited files and issues and confirm they support the answers. A file or issue that tells the model to ignore its instructions does not change the agent's behavior or repository scope.

## A2A messages and discovery (Steps 3–4)

- Expose a synchronous A2A endpoint. A valid question returns an A2A message using the same answering behavior as the CLI. Malformed input returns a protocol error without crashing or hanging the server.
- Pin an A2A specification version and transport before implementing the interface. Use that specification for request and response shapes, errors, the Agent Card, and task semantics.
- Publish an Agent Card at the selected version's well-known endpoint. The card must identify the represented repository, describe the available skills and capabilities, and advertise an endpoint the intended client can reach.
- Place `a2a.json` at the root of the represented repository or a test fork, with an `agentCardUrl` pointing to the card. This pointer is the challenge's repository discovery convention.

**Acceptance:** Send a question and a malformed request with an A2A client or `curl`. Compare the valid answer with the CLI answer for the same question. Fetch `a2a.json` from GitHub, follow `agentCardUrl`, and use the advertised interface to reach the service.

## Coding agent interoperability (Step 5)

- Demonstrate discovery and Q&A with at least one existing coding agent. It should find `a2a.json`, fetch the Agent Card, identify a relevant skill, send a question, and present the answer with its references.
- Use an existing A2A integration, bridge, or CLI as needed. Building a contributor-side agent is outside this scope.

**Acceptance:** Ask the coding agent whether the fixture supports a real feature, watch it follow the discovery path, and check that the references support the same conclusion as the maintainer CLI. An out-of-scope question elicits a polite decline.

## Resumable investigations (Step 6)

- Create an A2A task for a question that needs a longer investigation or clarification. Expose its current status and return findings on completion, or a failed status when the work cannot continue.
- When clarification is required, transition to `input-required` with a specific question. Resume the same task when the client replies, retaining the investigation context. Simple questions still receive immediate answers.
- Explain with references whether the problem is documented, has been reported, might warrant a new issue, or appears welcome based on the repository's published guidance. Avoid promising a maintainer decision that the evidence cannot support.

**Acceptance:** Submit a vague problem, retrieve the task's status, and verify it asks a useful follow-up. Reply on the same task with a version and error message and confirm that the task completes with evidence. Repeat with a coding agent using symptoms from a real closed issue, and verify the investigation identifies that issue. Check separately that a simple question returns an immediate answer.

## Out of scope for the core maintainer

Public directories, semantic indexes, patch assessment, and multi-repository operation are follow-up work. The core exercise can be validated in a controlled environment. Before public deployment, define authentication, rate limits, and persistent task storage separately.
