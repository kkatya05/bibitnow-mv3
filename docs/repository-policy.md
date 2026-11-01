# GitHub contribution and protection policy — B2

Use `main` as the protected integration branch. Developers work on feature branches and open pull requests.

## Configure on GitHub

Go to **Settings → Rules → Rulesets → New branch ruleset**, target `main` and enable:
- Require a pull request before merging.
- Require at least **one approval** from another contributor.
- Require status checks to pass before merging: select the CI job **verify** after its first successful workflow run.
- Block force pushes and deletions.
- Prevent bypassing these rules, if available for the repository plan.

**Note:** Repository ruleset availability/enforcement depends on GitHub plan and repository visibility. The rules cannot be activated from this connector; the owner must confirm that the rules are active. For a private repository on a plan without enforced protection, enforce review by team convention or choose an eligible plan/visibility.

## Review checklist
- `npm run lint`, `npm test`, `npm run build`, `npm run verify:build` pass.
- Chrome loads the built `dist` directory.
- Licensing of any imported upstream code has been reviewed.
- No API keys or secrets in commits.
