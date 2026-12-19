# Local reviewer baseline

## Fixture status

Use the public [ReviewMe challenge fixture](https://github.com/JohnCrickett/ReviewMe). The project owner confirmed Actions is enabled. The authenticated file read succeeded. GitHub reported repository read access and that PR #1 is unlocked, but those checks do not establish the credential's ability to post a comment.

| Pull request                                                                       | Head revision                              | Expected result                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#1: Refund ratios and reporting](https://github.com/JohnCrickett/ReviewMe/pull/1) | `d098a2c87c87d4685a0679e4a6a2c6e66214b854` | Identify the fake secret in `app/config.py`. The nested conditionals in `app/pricing.py` are intentional. The unchanged `process_refund` caller in `app/checkout.py` rejects nonpositive totals before calling `apply_refund`, so the division in `app/orders.py` is guarded. |
| [#2: Spelling fix](https://github.com/JohnCrickett/ReviewMe/pull/2)                | `b534065bef0e08bb9ccdda5499f00ccd9bc223be` | The patch changes one misspelling in a comment in `app/checkout.py`. No actionable finding is expected.                                                                                                                                                                       |

## Observed live results

- **Authenticated GitHub read: passed.** `GET /repos/JohnCrickett/ReviewMe/pulls/1/files` returned HTTP 200. All six files included patches: `app/config.py`, `app/orders.py`, `app/pricing.py`, `app/report.py` (651 changed lines), `tests/test_pricing.py`, and `uv.lock` (783 changed lines).
- **Invalid model key: passed.** `npm run --silent dev -- review-pr --owner JohnCrickett --repo ReviewMe --pr 1` reached OpenAI and reported `OpenAI authentication failed (HTTP 401)` on stderr. Exit status was 1 and stdout was empty. The PR head stayed at the revision above, with zero PR comments and zero inline review comments before and after.
- **Earlier valid-key review: blocked.** The configured key retrieved metadata for `gpt-4.1-mini` (HTTP 200). The review exited 1 with `OpenAI review request failed (HTTP 429)` on stderr. A minimal prompt to the same model also returned HTTP 429 with a quota or billing indication.
- **Later valid-key review: passed.** A `gpt-4.1-mini` run on [ReviewMe #1](https://github.com/JohnCrickett/ReviewMe/pull/1) at `d098a2c87c87d4685a0679e4a6a2c6e66214b854` exited 0 and identified the planted credential in `app/config.py`. Both pull request and inline review comment counts stayed at zero. See [PR #1's live fixture evidence](https://github.com/pertrai1/repo-agents/pull/1#what-the-tests-taught-us).

## Live checks

1. Confirm comment permission for the intended publishing credential through repository or credential settings before workflow automation.
2. Run the [local review command](../../README.md#local-pull-request-review) with valid credentials. Record the model, exit status, and a finding identifying the fake secret by file. Record token usage if available.
3. On the same revision, repeat with a nonempty invalid model key scoped to that run. Record the authentication error, nonzero exit, and empty review stdout. Compare the PR's comments before and after the runs. Keep credential values and raw patches out of the record.

Offline tests simulate the GitHub and OpenAI responses. They check that the requested patches reach the model request, a model response reaches stdout, and a rejected model key leaves stdout empty. The tests do not establish what the live model will report.

## Limitations

- The command runs manually and keeps no run history. It has no retry or application-level timeout; a rate limit can end a run, and a stalled request can hold the terminal.
- GitHub caps the file list at 3,000 entries. If the response reaches that cap, the command fails without sending an unverified partial list to the model. It reports files without a usable patch and fails if none can be reviewed.
- One model request carries all available patches together, including lockfiles. Large diffs can exceed the model's context limit. The reviewer has no title, description, or unchanged caller context.
- Model output masks configured credentials and recognizable Stripe-style secret keys. Other source secrets may still appear in model output; review the output before sharing it. The command strips terminal control characters from interactive review output and preserves them in piped output.
- Findings can vary between runs and may be wrong. The spelling-only comparison becomes a publishing acceptance check in Step 4.
