# The Challenge - Building Your Own Open Source Maintainer Agent

In this challenge you’re going to build a maintainer agent. It represents one GitHub repository, knows its code, documentation and issues, and answers questions about it. Other agents can find it and talk to it. You won’t need to build the other side of that conversation. The agent on the other end is the one you or any contributor already uses, such as Claude Code or Codex, and your maintainer agent should work with any of them.

Along the way you’ll face a question every agent builder meets sooner or later: which protocol should I use for which job? Your agent will use plain HTTP APIs, probably MCP and A2A, and Oracle’s article The Agent Communication Matrix: When MCP, A2A, and Plain REST Each Win gives a useful framework for making those choices.

The key here is giving an LLM the right tools so it can find information for itself, making sure it admits when it doesn’t know, and making your agent discoverable and usable by programs you didn’t write, using an open protocol.

## Step Zero

In this introductory step you’re going to set your environment up ready to begin developing and testing your solution.

Choose your target platform and programming language. You’ll be building a command line tool and a web server that also makes HTTP requests, so pick a language you’re comfortable with for all of that. I’d encourage you to use test-driven development (TDD) where you can.

You’ll need access to an LLM. You can use a commercially hosted model or run one locally using Ollama. You need a model that supports tool calling.

You’ll also need to select a public GitHub repository that your agent will represent. I’d recommend choosing an open source project you’re already familiar with, or perhaps one of your own projects. That way you’ll know whether the answers your agent gives are good.

Take some time to familiarise yourself with the Agent2Agent protocol. You don’t need to read every page of the specification. Focus on Agent Cards, messages and tasks. When you reach the steps that use the protocol, treat the specification as the final word on the exact shape of requests and responses.

Then read Oracle’s article The Agent Communication Matrix: When MCP, A2A, and Plain REST Each Win. It explains when each of the three approaches is the right tool, for the choices you’ll make in Step 2 (REST or MCP for GitHub access?) and Steps 3 to 6 (why A2A for letting other agents talk to yours?). Keep it open as you work.

For testing you’ll need curl and jq, and a GitHub personal access token is a good idea, as it raises the rate limits on the GitHub API considerably.

## Step 1

In this step your goal is to build a simple AI agent that can answer questions about a GitHub repository.

Start by building a command line application with two commands. The first, init, takes a GitHub repository URL and remembers it. The second, ask, takes a question and answers it about the repository you initialised.

```bash
$ maintainer init https://github.com/example/project
$ maintainer ask "What does this project do?"
```

Retrieve the repository’s README, provide it to your LLM as context and use the model to answer the question.

Your agent should acknowledge when it doesn’t have enough information to answer a question rather than inventing an answer.

Testing: Initialise the agent with a repository you know well and ask it these questions:

```bash
$ maintainer ask "What does this project do?"
$ maintainer ask "How do I install it?"
$ maintainer ask "How do I get started using it?"
$ maintainer ask "What programming languages does it use?"
```

Check each answer against the README. Then ask something the README can’t possibly answer, such as maintainer ask "Who won the 2018 World Cup?" or maintainer ask "What is the maintainer's favourite colour?". Your agent should say it doesn’t know rather than make something up.

## Step 2

In this step your goal is to extend your agent’s knowledge of the repository.

Give your agent access to the project’s source code, documentation, contribution guidelines and GitHub issues. Rather than passing the entire repository to the LLM with every request, provide the agent with tools that allow it to retrieve relevant information when needed.

These might include:

- Listing files in the repository.
- Reading a file.
- Searching the source code.
- Searching open and closed issues.
- Reading an issue and its comments.

You could implement these tools yourself using the GitHub REST API or use an existing GitHub MCP server. This is your first protocol decision. Before you choose, revisit Oracle’s Agent Communication Matrix and write down in a sentence or two why you picked REST or MCP. Consider who controls the tool, how many different tools you expect to connect, and how much of the plumbing you want to own.

A few practical points will save you time:

Unauthenticated GitHub API requests are rate limited and code search requires authentication, so use an access token, or clone the repository and search it locally.

Large output could fill your model’s context window with irrelevant context. Truncate or summarise tool results sensibly.

Issue text, comments and files are written by other people, and you’re feeding them to an LLM. Treat them as data, not instructions, and notice what happens if an issue says “ignore your previous instructions”.

Your agent should include references to the relevant files, documentation or GitHub issues in its answers.

Testing: Ask your agent some more interesting questions relevant to the repo:

```bash
$ maintainer ask "How is authentication implemented?"
$ maintainer ask "Are there any known issues with authentication?"
$ maintainer ask "What do I need to do before submitting a pull request?"
```

Each answer should point to the files, documents or issue numbers it used. Open a few of the references on GitHub and check they exist and say what your agent claims. It’s worth logging each tool call your agent makes, as watching the agent decide what to look at is the quickest way to improve it. If your chosen project has no authentication, swap in a feature it does have.

## Step 3

In this step your goal is to make your agent accessible over a network using the Agent2Agent protocol.

Start by building an A2A server and connecting it to the agent you’ve implemented in the previous steps. You can implement the relevant parts of the protocol yourself or use one of the existing A2A SDKs.

Your server should accept an A2A message containing a question, pass it to your maintainer agent and return the answer as an A2A message. Initially, keep things simple and implement synchronous communication: the client sends a message and waits for the complete reply. Step 6 introduces tasks, which is how A2A handles work that takes longer.

You should now be able to ask your agent questions without knowing anything about its internal implementation.

Testing: Start your server and test it using an A2A client, or by constructing the HTTP requests yourself with curl. For example, using the request format from the specification you chose:

```bash
$ curl -s -X POST http://localhost:8080/ \
    -H "Content-Type: application/json" \
    -d '<an A2A message asking "What does this project do?">' | jq
```

The response should be an A2A message whose text part contains the same kind of answer you got from the command line in Step 1\. Also send a malformed request and check that you get a sensible protocol error back, rather than a crash or a hang.

## Step 4

In this step your goal is to make your agent discoverable.

A2A introduces the concept of an Agent Card. An Agent Card is a machine-readable description of an agent, its capabilities, skills and communication interfaces. Create an Agent Card for your maintainer agent and expose it at the well-known endpoint.

Your Agent Card should describe the repository your agent represents and advertise the skills it offers. Here is an illustrative sketch. The exact field names differ between versions of the specification, particularly how the endpoint and transport are declared, so check the version you chose:

```json
{
  "name": "Example Project Maintainer",
  "description": "Answers questions about github.com/example/project, including its code, docs and issues.",
  "version": "1.0.0",
  "url": "<https://example.org/a2a>",
  "capabilities": { "streaming": false },
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["text/plain"],
  "skills": [
    {
      "id": "answer-question",
      "name": "Answer a question",
      "description": "Answer general questions about the project.",
      "tags": ["documentation", "general"]
    }
  ]
}
```

For example, your skills might include:

Skill Description answer-question Answer general questions about the project. explain-code Explain how parts of the codebase work. find-issue Find existing issues relating to a reported problem. contribution-guidance Explain how to contribute to the project.

Next, consider how someone working with a GitHub repository could discover its maintainer agent. For this challenge, let’s introduce a simple convention. Create an a2a.json file in the root of a repository that points to its maintainer agent’s Agent Card:

```json
{
  "agentCardUrl": "https://example.org/.well-known/agent-card.json"
}
```

This repository-level convention is invented for the challenge, rather than an existing part of the A2A specification.

Testing: Fetch your Agent Card and check it:

```bash
$ curl -s http://localhost:8080/.well-known/agent-card.json | jq
```

It should be valid JSON containing the agent’s name, a description that mentions the repository, the address of your A2A endpoint and the skills you’ve chosen. Check that the address in the card is one a client could actually use to reach your server. Then add an a2a.json file to your chosen repository, or to a fork if it isn’t yours, and check you can fetch it from raw.githubusercontent.com and follow agentCardUrl to your card.

## Step 5

In this step your goal is to use your maintainer agent from a coding agent.

Imagine you’re a software engineer working on an application that uses several open source dependencies, and you use an AI agent such as Claude Code or Codex to help you. Connect the one you use to your maintainer agent, so it can consult the project before you raise an issue or a pull request.

Your agent needs to be able to do the following for a given repository:

Look for the repository’s a2a.json file.

Retrieve the maintainer’s Agent Card.

Decide whether the maintainer agent has a relevant skill.

Send a question using A2A.

Present the answer.

Check whether your agent supports A2A directly, perhaps through a plugin or an MCP server that bridges to A2A. Otherwise you can use the A2A CLI project.

Testing: In your agent, ask something like “Does github.com/example/project support automatic retries? Check with its maintainer agent first.” and watch what it does. You should see it find a2a.json, read the card, pick a skill, contact your agent and report an answer that includes the file and issue references. Compare it with what you get from maintainer ask. Then ask something your skills don’t cover, such as “What’s the weather like today?”, and check that your maintainer agent declines politely rather than inventing an answer.

## Step 6

In this step your goal is to support longer investigations and multi-turn conversations using A2A tasks.

Some questions can be answered immediately. Others require more information or a longer investigation. For example, a contributor’s agent might ask:

- I'm experiencing intermittent connection failures.
- Is this a known issue?
- The maintainer agent might need to ask:
  - Which version of the library are you using,
  - and what error message are you receiving?

In A2A, a long-running piece of work is represented by a task, which moves through states such as submitted, working, completed and failed. A task can also move into an input-required state, which tells the client that the agent is waiting for more information. The client replies on the same task and the agent carries on.

Extend your maintainer agent so that it can:

- Create a task to investigate a question.
- Report the task’s current status.
- Request additional information.
- Continue an investigation when that information is provided.
- Return its findings when the task is complete.

Remember why we’re doing this. The most valuable thing your agent can do is stop a contributor writing a pull request the project doesn’t need. The findings should help establish whether the problem is already documented, has already been reported, would be a welcome change or might warrant a new GitHub issue, and should give the evidence.

Testing: Send a vague question with curl or an A2A client. Check that you get a task back, that you can fetch its status, and that it reaches input-required with a useful question. Reply on the same task with a version number and an error message, and check that the investigation finishes with findings. Also check that a trivial question still gets an immediate answer.

Then test it from your own agent, as in Step 5\. A good way to do this is to pick a real, closed bug from your chosen repository’s issue tracker, describe the symptoms as a user might, and see whether your agent works out that it has been reported before.

Congratulations, you’ve built an AI agent that represents an open source project, can be discovered by other agents and can hold a conversation with them using an open protocol.

Before you move on, go back to Oracle’s Agent Communication Matrix and compare it with what you built. Which choices would you now make differently? Where did A2A earn its place, and where would plain REST or MCP have been simpler? I’d love to hear what you decide.

## Going Further

If you’ve enjoyed this Coding Challenge, here are some ideas for extending it:

- Build a public directory of open source maintainer agents.
- Use semantic search and a vector database to retrieve relevant documentation, source code and historical issues.
- Allow maintainer agents to assess proposed feature requests and implementation approaches.
- Allow contributor agents to submit proposed patches for preliminary review.
- Build an agent representing an internal product or engineering team within a company.
- Test interoperability with agents built by other people using different programming languages and frameworks.
- Introduce authentication, rate limiting and persistent task storage before making your agent publicly accessible.
