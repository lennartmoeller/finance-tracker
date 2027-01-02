# Hosting

Why the finance tracker ships as a Helm chart with its own PostgreSQL, how nginx, the migrate step and the network policy guard it, how a manual run releases everything, and how the extension finds and updates itself.

## A Helm chart on K3s is the only production deployment

**Id:** 4fade0dd-8483-47e6-9e4d-862672214e6a
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12

The repository publishes a Helm chart and the images it uses, and the home network's K3s cluster deploys the finance tracker from them.
Docker Compose stays the local way to run and test the system.

**Reason:** the maintainer likes Helm charts and deploys every other application in the cluster as one, so one packaging serves them all, and the home network already installs third-party software as wrapper charts.

**Rejected alternative:** unknown.

## The cluster's data is production data, the local data is test data

**Id:** 52452f47-4a09-4e37-9397-b1052196ebe2
**Type:** constraint
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**Verification:** contradicted — since 2026-11-25 a merge reaches the cluster only with the next manual release (fd6b6ed5-4a97-4e7c-8109-f058d40dde80)
**Revisit when:** the home network backs up the cluster's database and has restored it once
**See:** hosting.md#a-helm-chart-on-k3s-is-the-only-production-deployment — 4fade0dd-8483-47e6-9e4d-862672214e6a — as of 2026-11-12
**See:** hosting.md#the-cluster-starts-with-an-empty-database — 5b7412c9-d0d0-4e06-8be8-8287ff03c2f7 — as of 2026-11-12

The cluster's PostgreSQL holds the data the maintainer works with, so a change to it by hand starts from a dump and waits for the maintainer's go, and every merge to `main` reaches it by itself.
The Compose database on the maintainer's machine is test data, which a check may reset or destroy.

**Reason:** nothing backs up the cluster's database until the home network adds backup and recovery, so a mistake there cannot be undone, while the local data serves only trying things out.

**Consequence:** resetting the Compose database loses the history that only it holds, from before the cluster started empty.

## The chart has fixed names, two values and one Secret

**Id:** b502b030-c0d4-4e30-a029-2373ba15ae07
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** the coding agent's proposal, agreed in the home network's planning and confirmed by the maintainer with the plan on 2026-11-12; the planning of the sign-in, confirmed by the maintainer on 2027-01-01
**See:** hosting.md#a-helm-chart-on-k3s-is-the-only-production-deployment — 4fade0dd-8483-47e6-9e4d-862672214e6a — as of 2026-11-12
**See:** sign-in.md#passkeys-are-checked-against-a-fixed-address — fcfb5a67-7391-45dd-80c5-5dd7068c9123 — as of 2027-01-01

The chart names its resources `backend`, `frontend`, `postgres` and `price-fill`, without the release name and without template helpers, so one release lives per namespace.
It reads the existing Secret `finance-tracker` with `API_TOKEN`, `LOGO_DEV_SECRET_KEY` and `POSTGRES_PASSWORD` and never creates it, and its values for a deployment are the required `origin` and the optional `frontend.nodePort`.
It has no probes, resource limits, Ingress, Helm hooks, CRDs, `lookup` or random values.

**Reason:** the nginx configuration's `http://backend:3000` then works in Compose and in the chart alike.

**Reason:** the home network is the chart's one consumer and sets only its address and at most the port; Argo CD renders with `helm template`, so a looked-up or random value would change on every render; the backend's migrate step retries until PostgreSQL answers, so probes would add nothing.

**Rejected alternative:** resource names prefixed with the release name through template helpers, Helm's convention, which needs the backend's name passed into the nginx configuration.

**Consequence:** `helm lint --strict` passes without `origin`, while `helm template` fails, so a deployment that lacks it is caught where it is rendered and not by this repository's check.

**Consequence:** `POSTGRES_PASSWORD` goes unescaped into the backend's database URL, so it must be URL-safe.

**Consequence:** the PostgreSQL image is pinned in `compose.yaml` and in `chart/values.yaml`, each bumped by its own Dependabot ecosystem.

## The chart brings its own PostgreSQL

**Id:** 8d06b288-8164-4561-a4e8-a7bf80152a0d
**Type:** decision
**Status:** needs-review
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**Verification:** contradicted — Dependabot no longer runs since 2026-11-22; Renovate updates the PostgreSQL pins of compose.yaml and chart/values.yaml

The chart runs PostgreSQL as a StatefulSet from the image Compose uses, with its volume from a claim template on K3s's local path provisioner and the superuser's password from the chart's Secret, so the migrate step may create the database `pgschema_plan`.

**Reason:** the chart installs a complete finance tracker on its own, as Compose does locally, and one instance per application needs no decision about later applications.

**Rejected alternative:** a database URL from outside, which keeps the chart smallest but leaves the finance tracker uninstallable until the home network decides its PostgreSQL arrangement, and needs the right to create a database granted by hand.

**Rejected alternative:** a CloudNativePG cluster, whose failover, object-storage backups and major upgrades a single node mostly leaves unused, at the cost of an operator, its CRDs and managed roles.

**Consequence:** a PostgreSQL major upgrade stays a dump and restore by hand, as in Compose, and backups come from the home network.

## The migrate step is the backend pod's init container

**Id:** 48a4f722-cea0-4232-a662-ac0692bb6fce
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** the coding agent's proposal, agreed in the home network's planning and confirmed by the maintainer with the plan on 2026-11-12
**See:** database.md#pgschema-brings-the-database-to-schemasql-before-the-backend-starts — 394c5719-fa83-4862-a00a-a71b972bebc3 — as of 2026-11-12

The backend runs as one pod replaced by the `Recreate` strategy, and its init container runs the migrate step from the same image, so the step runs once before the backend starts and never beside an older pod's.
A refused plan keeps the pod in its init container and the backend down, until the change by hand has run and the init container's next retry applies the rest.

**Reason:** Argo CD turns Helm's pre-install and pre-upgrade hooks into a sync phase that runs before PostgreSQL's StatefulSet exists on the first sync.

**Reason:** `Recreate` is the only strategy that guarantees no two migrate steps overlap, which pgschema needs because it takes no lock; and with every release merged into the cluster automatically, a stopped backend is the visible signal.

**Rejected alternative:** a migrate Job as a Helm hook, for the sync order above.

**Rejected alternative:** the default `RollingUpdate`, which keeps the old backend serving through a refusal but can overlap a terminating pod's migrate step with a newer one's.

**Rejected alternative:** a CI job that plans the schema against the last release's, which stays red for every change that needs a hand step and so cannot gate.

**Consequence:** the backend is down from a refused plan until the change by hand runs in the cluster.

## Only the frontend is reachable from outside the cluster

**Id:** f866a1c6-6b1a-4757-a8c9-1cbca2957be3
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** a proposal from the home network's planning, decided by the maintainer on 2026-11-12
**Superseded by:** 7a3ac308-5791-481d-a83e-34540a1c58be

The frontend's Service is a NodePort, and the backend's and PostgreSQL's are cluster-internal.
The browser extension's address in the cluster is the frontend's origin, whose nginx forwards `/rpc` to the backend with its own token, and the daily price fill calls the backend inside the cluster.

**Reason:** the frontend's port grants full access without a token anyway, so a backend NodePort with its token check adds an exposed port and a value but no protection.

**Rejected alternative:** a NodePort for the backend as well, which the extension would reach with its own token.

**Consequence:** in the cluster the extension's token goes unused; locally it still guards the backend's port 3000.

## A NetworkPolicy admits only the backend to PostgreSQL

**Id:** 8dbdac08-a144-4b93-a4c8-a0b1e059df2e
**Type:** decision
**Type:** constraint
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12, narrowed from the namespace's pods to the backend's on a proposal from the home network's planning of the same day

The chart always ships a NetworkPolicy that admits connections to PostgreSQL's pod only from the backend's pod, whose init container runs the migrate step, and has no value to switch it off.

**Reason:** the node forwards LAN traffic to pod addresses, so a LAN host that routes the pod network through the node reaches PostgreSQL's port directly, and K3s enforces NetworkPolicies; the chart owns PostgreSQL, so its isolation lives with it.

**Rejected alternative:** the password alone, leaving any policy to the home network's wrapper chart.

## nginx serves the frontend and adds the API token

**Id:** 5de12c1a-cef7-49ba-8e78-8dc488c7f6b3
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**Revisit when:** the frontend's port becomes reachable from beyond the LAN and the home network's VPN
**Superseded by:** 76ee4852-6242-4379-b010-b3ae989f526d

The frontend's image serves its production build on the official nginx image, which proxies `/rpc` and `/logos` to the backend and adds `Authorization: Bearer` with `API_TOKEN` from its environment, through the image's template substitution.
The frontend's code knows no token, and its dev server adds the token the same way during development.

**Reason:** the page loads logos as `<img>`, which cannot carry a bearer header, so a server must add the token, and nginx is the standard static server and reverse proxy.

**Rejected alternative:** the backend serving the frontend on a second, token-free port, which saves the image and nginx but adds hand-written static file serving and a second authorization mode to the backend.

**Rejected alternative:** a login in the frontend with a cookie, which protects the data on the LAN but needs a login screen, cookie handling in the backend and a changed dev proxy.

**Consequence:** whoever reaches the frontend's port on the LAN or through the VPN reads and changes all data without a login, as anyone on `localhost` can with Compose.

**Consequence:** a second image, and nginx's configuration as one more language.

## The frontend's image follows nginx's mainline series

**Id:** 54ea2989-5dba-49f4-9b35-f51482d5db20
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**See:** hosting.md#nginx-serves-the-frontend-and-adds-the-api-token — 5de12c1a-cef7-49ba-8e78-8dc488c7f6b3 — as of 2026-11-12
**Superseded by:** a1896607-2947-42a0-b5b8-c982ea65fe78

The frontend's image starts from nginx's mainline series, and Dependabot bumps it like every other base image.

**Reason:** nginx recommends mainline for most users, and Dependabot proposes the highest version, which is always mainline, without further configuration.

**Rejected alternative:** the stable series, which needs a Dependabot ignore rule for the mainline minor, raised by hand each year when a new stable series appears.

## Compose runs the production frontend too

**Id:** 5fbdcb95-902a-4127-b0ce-d9309308937e
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**See:** hosting.md#nginx-serves-the-frontend-and-adds-the-api-token — 5de12c1a-cef7-49ba-8e78-8dc488c7f6b3 — as of 2026-11-12

Compose builds and runs the frontend's nginx image beside the backend, so running the system for use is one Compose command, and the frontend's dev server serves development and the mock mode only.

**Reason:** Compose is the local test path, so it runs the same frontend image and configuration as the cluster.

**Rejected alternative:** the frontend's dev server for use as well, which leaves the production build and the nginx configuration untested until the cluster.

## The cluster starts with an empty database

**Id:** 5b7412c9-d0d0-4e06-8be8-8287ff03c2f7
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12

The cluster's PostgreSQL starts empty: the extension syncs every account again and `price.fill` refills the prices, and no procedure moves data from a Compose database.

**Reason:** the home network treats the finance tracker as early and resettable.

**Rejected alternative:** moving the Compose database once by `pg_dump` into the cluster, with the command in the home network's stage plan or as a procedure in `CONTRIBUTING.md`.

**Consequence:** history that the banks no longer export exists only in the Compose database on the maintainer's machine, as long as its volume exists.

## Every merge to `main` releases everything under one version

**Id:** 66a5b052-777d-4820-a44a-5ce88ba18203
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**Superseded by:** df546a83-10d4-4cb5-b211-5f0bc2cfdeba

Each push to `main` derives the next semantic version from the last `v*` tag and the pushed commit's Conventional Commit subject, tags the commit, and publishes the images, the chart and the signed extension under that version.
The version lives only in the tag: `chart/Chart.yaml` and the extension's `package.json` hold `0.0.0`, which the release overwrites in its build, and no release commit goes to `main`.
The first release is 1.0.0, from a pull request titled as a breaking change.

**Reason:** no manual step, the maintainer's established release pattern, and squash merges with Conventional Commit titles already give one typed commit per merge.

**Reason:** a tag-only version needs no bot push to `main` and no `[skip ci]`.

**Reason:** a plain `feat` from 0.0.0 computes 0.1.0, which addons.mozilla.org rejects because the extension's 0.1.0 is already signed, and Firefox updates only upward.

**Rejected alternative:** a release started by hand, a manual step and a hand-picked version each time.

**Rejected alternative:** release-please, a further tool with two configuration files, a changelog and bot pull requests.

**Rejected alternative:** committing each version back to `main`.

**Rejected alternative:** a first release 0.2.0 from a hand-made seed tag `v0.1.0`.

**Consequence:** docs and chore merges make patch releases too, and every release signs an extension version on addons.mozilla.org.

**Consequence:** the home network merges every new chart version once its CI, which only renders the chart, passes, so this repository's CI is the only gate before a release reaches the cluster.

## The release runs CI first

**Id:** 177c7b22-84f6-468c-ba73-92b877b89581
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** the coding agent's proposal, confirmed by the maintainer with the plan on 2026-11-12
**See:** hosting.md#every-merge-to-main-releases-everything-under-one-version — 66a5b052-777d-4820-a44a-5ce88ba18203 — as of 2026-11-12
**Superseded by:** b368c677-0135-4fc5-bfad-4c1091edef1d

The release workflow calls the CI workflow on the pushed commit before it computes a version, and CI no longer runs on pushes to `main` by itself, so `main` runs CI once.

**Reason:** `main` has no branch protection and every release reaches the cluster by itself, so a merge with a red check must not publish.

**Rejected alternative:** branch protection that requires CI, a setting outside the repository's files.

**Rejected alternative:** publishing in parallel with CI.

**Consequence:** a release waits for CI.

## CodeQL runs in its own workflow

**Id:** 251325d9-379c-4773-9558-86a1839ed5dc
**Type:** decision
**Type:** workaround
**Status:** superseded
**Evidence:** confirmed
**Source:** the coding agent's proposal after code scanning's pull request check found no matching analysis on `main`, confirmed by the maintainer on 2026-11-12
**Revisit when:** CodeQL names an analysis in a called workflow after the called file
**See:** hosting.md#the-release-runs-ci-first — 177c7b22-84f6-468c-ba73-92b877b89581 — as of 2026-11-12
**Superseded by:** 67298134-5ceb-4fd8-bc0b-1bb0daa1df54

CodeQL scans in `codeql.yml` on pull requests and pushes to `main`, outside the CI workflow that the release calls.

**Reason:** CodeQL names an analysis after the workflow file that started the run, so inside the called CI workflow `main`'s analyses were filed under `release.yml` and the pull requests' under `ci.yml`; code scanning compares a pull request only with the same configuration on `main`, and reported "1 configuration not found" instead of the alerts the pull request introduces.

**Rejected alternative:** CodeQL in the CI workflow with the check's neutral result accepted, which leaves every pull request without its comparison of new alerts.

**Consequence:** a release no longer waits for CodeQL, which never gated it, since alerts do not fail the analysis job.

## Pull requests build the images and lint the chart

**Id:** 1488636a-b6b9-4e1b-87ff-f9b89b5dd1b9
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**Superseded by:** eb168b47-4285-4f60-a5ce-6f367515061e

CI builds both images without pushing them and runs `helm lint --strict` on the chart with the Helm version in `.tool-versions`, which the release uses too; `pnpm check` stays the local quality gate for the code.

**Reason:** every merge releases, so a broken Dockerfile, production build or template must fail before the merge, and the release needs Helm anyway.

**Rejected alternative:** `helm template` piped into `kubeconform -strict`, a second hand-pinned tool that repeats the home network's check on every chart version.

**Rejected alternative:** no checks before the merge, which tags broken releases.

**Consequence:** Dependabot cannot bump Helm's version, so `.tool-versions` is updated by hand, like `.nvmrc`.

## The chart is an OCI artifact on ghcr.io

**Id:** 33fa8b04-bf77-477e-b507-ec89896257bd
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12

The release pushes the chart to `oci://ghcr.io/lennartmoeller/charts`, next to the images.

**Reason:** one registry and one login for every artifact, no further branch or action, and Argo CD builds a public OCI dependency without credentials.

**Rejected alternative:** a Helm repository on GitHub Pages through chart-releaser, which adds a `gh-pages` branch, an action and an index that grows with every release.

**Consequence:** the packages that the release pushes from this public repository come out public, so the cluster pulls them without credentials; GitHub's documentation contradicts itself on whether a pushed package inherits the repository's visibility, and the first release on 2026-11-12 showed that it does.

## The user enters the backend's address in the popup

**Id:** 89fc97da-5d46-4302-b7b8-5bfbc454bef9
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**Verification:** corroborated — the cluster's address is HTTPS since 2027-01-01, while Compose, which the same build serves, stays plain HTTP
**Revisit when:** the extension no longer has to reach a plain-HTTP address

The popup's form "Connect to the backend" asks for the backend's address beside the API token, opens whenever loading fails as unreachable or unauthorized and from a settings button in the header, and requests the host permission for the address's origin when saved, through optional host permissions.
The extension's pages drop Firefox's default `upgrade-insecure-requests` with an explicit content security policy, so a plain-HTTP address stays HTTP in a release build.

**Reason:** one signed build serves Compose and the cluster, the public repository holds no LAN address, and a changed address needs no release; an update could not grant a new host permission by itself anyway.

**Reason:** the settings button changes the address while the old one still answers.

**Rejected alternative:** the cluster's address built in by the release, which leaves the signed build unable to reach a local Compose backend and needs a release plus a permission toggle in `about:addons` for every change of address.

**Rejected alternative:** the form on failure alone, which saves the button but changes the address only once the old one fails.

**Consequence:** Mozilla's add-on policies ask for encryption "when transporting data remotely", which the cluster's address gives, while a plain-HTTP address is the user's choice, not the add-on's.

## Firefox updates the unlisted extension from the GitHub releases

**Id:** 229cf894-ae28-4bab-9a5c-f1a090ec25ec
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer, 2026-11-12
**Verification:** contradicted — since 2026-11-25 only a manual run releases (fd6b6ed5-4a97-4e7c-8109-f058d40dde80), not every merge, though each release still changes the backend and the extension together
**See:** hosting.md#every-merge-to-main-releases-everything-under-one-version — 66a5b052-777d-4820-a44a-5ce88ba18203 — as of 2026-11-12

addons.mozilla.org signs the extension on the unlisted channel, and every GitHub release carries the signed XPI and an `updates.json` that lists it, which the manifest's `update_url` names through the latest release, so Firefox installs each new version within a day by itself.
The XPI is public, as the repository is, and the first installation is "Install Add-on From File" with a release's XPI.

**Reason:** every merge releases, so only automatic updates keep the extension in step with the backend, whose API makes no compatibility promises.

**Rejected alternative:** installing each release's XPI by hand, which leaves the extension behind the backend.

**Rejected alternative:** keeping the XPI out of the public release as a workflow artifact, which rules out automatic updates.

**Consequence:** that Firefox follows GitHub's two HTTPS redirects from `update_url` to the asset is read from Firefox's source, not documented by Mozilla.

## Every merge to main commits its version, tags it and releases everything from the tag

**Id:** df546a83-10d4-4cb5-b211-5f0bc2cfdeba
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** conversation 2026-11-22
**See:** hosting.md#every-merge-to-main-releases-everything-under-one-version — 66a5b052-777d-4820-a44a-5ce88ba18203 — as of 2026-11-22
**Superseded by:** fd6b6ed5-4a97-4e7c-8109-f058d40dde80

Each push to `main` computes the next version with `lennartmoeller/next-version` from the last `v*` tag and the merged pull request's title, writes it into `chart/Chart.yaml` as `version` and `appVersion` and into the extension's `package.json`, commits `chore(release): <version> [skip ci]` through the repository's deploy key, tags that commit, and builds the images, the chart and the signed extension from the tag.

**Reason:** The version in the repository's files matches the released artifacts at their tag, the same way in all the maintainer's public repositories, and one action computes the version for all of them. The reasons to release every merge, no manual step and one typed squash commit per merge, still hold.

**Rejected alternative:** A version kept only in the tag and stamped into the files at build time, which needed no bot push to `main`.

**Consequence:** Most merges add a release commit on `main`, docs and chore merges still release a patch and sign an extension version on addons.mozilla.org, and the home network merges every new chart version once its CI passes, so this repository's required checks are the only gate before a release reaches the cluster.

## Rulesets gate the release, which no longer runs CI

**Id:** b368c677-0135-4fc5-bfad-4c1091edef1d
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** conversation 2026-11-22
**See:** hosting.md#the-release-runs-ci-first — 177c7b22-84f6-468c-ba73-92b877b89581 — as of 2026-11-22
**Superseded by:** c52b041e-e475-4fc2-9e92-d88b2d47774b

The release workflow runs on pushes to `main` without calling CI, and the `pull-requests` ruleset lets a pull request merge only by squash, with the `Quality` and `Images` checks passed on an up-to-date branch.

**Reason:** The ruleset now keeps a red check from publishing, which the release's own CI run did while `main` had no protection, and every squash commit on `main` has the tree CI already passed, so a second run only doubled each release's time.

**Consequence:** A release starts at once after the merge, and `main` shows no CI result of its own.

## CodeQL runs as GitHub's default setup

**Id:** 67298134-5ceb-4fd8-bc0b-1bb0daa1df54
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation 2026-11-22
**See:** hosting.md#codeql-runs-in-its-own-workflow — 251325d9-379c-4773-9558-86a1839ed5dc — as of 2026-11-22

Code scanning's default setup with the extended query suite analyzes pull requests, pushes to `main` and a weekly schedule, and no workflow of the repository runs CodeQL.

**Reason:** Without a CodeQL workflow, no analysis can be filed under the wrong workflow file, the problem `codeql.yml` existed for, and nothing pins the CodeQL action. The code scanning rule of the `pull-requests` ruleset blocks a merge on new security alerts of high or higher severity.

**Consequence:** No path filters, so tests and fixtures are scanned too.

## Pull requests build the images and lint the chart, with tools from mise

**Id:** eb168b47-4285-4f60-a5ce-6f367515061e
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation 2026-11-22
**Verification:** contradicted — since 2026-11-25 only a manual run releases (fd6b6ed5-4a97-4e7c-8109-f058d40dde80), not every merge, though a release still takes every merged commit without another check
**See:** hosting.md#pull-requests-build-the-images-and-lint-the-chart — 1488636a-b6b9-4e1b-87ff-f9b89b5dd1b9 — as of 2026-11-22

CI's `Images` job builds both images without pushing them, and `mise run check`, CI's `Quality` job, runs `helm lint --strict` on the chart after `pnpm check`. `mise.toml` pins Node and Helm for development, CI and the release, and pnpm comes from mise as a bootstrap that switches itself to `packageManager`.

**Reason:** Every merge releases, so a broken Dockerfile, production build or template must fail before the merge, and one file pins the tools that Renovate's `mise` manager keeps current.

**Rejected alternative:** `helm template` piped into `kubeconform -strict`, a second pinned tool that repeats the home network's check on every chart version.

**Rejected alternative:** No checks before the merge, which tags broken releases.

**Consequence:** Renovate raises Helm, while Node, in `mise.toml` and in the Dockerfile's base image, is raised by hand in both places together, and `packageManager` stays the one pnpm pin.

## The frontend's image follows nginx's mainline series under Renovate

**Id:** a1896607-2947-42a0-b5b8-c982ea65fe78
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation 2026-11-22
**See:** hosting.md#the-frontends-image-follows-nginxs-mainline-series — 54ea2989-5dba-49f4-9b35-f51482d5db20 — as of 2026-11-22

The frontend's image starts from nginx's mainline series, and Renovate bumps it like every other base image but Node's.

**Reason:** nginx recommends mainline for most users, and Renovate proposes the highest version, which is always mainline, without further configuration.

**Rejected alternative:** The stable series, which needs an update rule for the mainline minor, raised by hand each year when a new stable series appears.

## Rulesets gate what a release takes, and the release runs no CI

**Id:** c52b041e-e475-4fc2-9e92-d88b2d47774b
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversations 2026-11-22 and 2026-11-25
**See:** hosting.md#a-manual-run-commits-the-version-tags-it-and-releases-everything-from-the-tag — fd6b6ed5-4a97-4e7c-8109-f058d40dde80 — as of 2026-11-25

The release workflow runs on a manual run on `main` without calling CI, and the `pull-requests` ruleset lets a pull request merge only by squash, with the `Quality` and `Images` checks passed on an up-to-date branch.

**Reason:** The ruleset keeps a red check from reaching `main`, so every commit a release takes has a tree CI already passed, and a second run would only double each release's time.

**Consequence:** `main` shows no CI result of its own.

## A manual run commits the version, tags it and releases everything from the tag

**Id:** fd6b6ed5-4a97-4e7c-8109-f058d40dde80
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation 2026-11-25
**See:** https://github.com/lennartmoeller/github-setup — a180fc35-41ed-43cb-bfe3-820678cb6018 — as of 2026-11-25
**See:** https://github.com/lennartmoeller/github-setup — e4fdafd0-d537-4326-ad14-a085b77927af — as of 2026-11-25

A manual run of `release.yml` on `main` lets `lennartmoeller/release-from-conventional-commits` compute the next version from the commits since the last `v*` tag, write it with `yq` into `chart/Chart.yaml` as `version` and `appVersion` and into the extension's `package.json`, commit `chore(release): <version> [skip ci]` through the repository's deploy key and tag that commit.
The images, the chart and the signed extension are built from the tag, and a `release` job creates the GitHub release with the XPI and `updates.json`, because the action cannot attach files that later jobs build.

**Reason:** The version in the repository's files matches the released artifacts at their tag, as in all the maintainer's public repositories, and every repository releases only on a manual run, so several merges, Renovate's included, reach the cluster and addons.mozilla.org together.

**Rejected alternative:** Releasing every push to `main` through `lennartmoeller/next-version`, as until 2026-11-25, which released, deployed and signed a version for every merged pull request.

**Consequence:** Merged pull requests wait on `main` until the next manual run, and the home network merges each new chart version once its CI passes, so this repository's required checks and the manual run are the gates before a release reaches the cluster.

## Renovate proposes no PostgreSQL major

**Id:** 8ed3c541-c1d7-4b70-825a-0df9a914ac2e
**Type:** decision
**Type:** constraint
**Status:** active
**Evidence:** inferred
**Source:** conversation 2026-12-12, after Renovate's pull request #96 for postgres 19.0
**Verification:** corroborated — the postgres 19 image's Dockerfile sets PGDATA to /var/lib/postgresql/19/docker beside 18's /var/lib/postgresql/18/docker
**Revisit when:** the postgres image upgrades an older data directory by itself, or the maintainer wants new majors proposed again
**See:** hosting.md#the-chart-brings-its-own-postgresql — 8d06b288-8164-4561-a4e8-a7bf80152a0d — as of 2026-12-12
**See:** database.md#pgschema-brings-the-database-to-schemasql-before-the-backend-starts — 394c5719-fa83-4862-a00a-a71b972bebc3 — as of 2026-12-12

`renovate.json` turns off major updates of the `postgres` image, which Compose and `chart/values.yaml` pin; minors and patches still come, and automerge.

**Reason:** the official image keeps each major's data in its own directory under the volume, so a bumped image finds none, initializes an empty cluster beside the old one, and the migrate step builds an empty schema on it: production would come up without its data, which stays unread in the old directory. A major therefore stays a dump and restore by hand, and pgschema must support it first; as of 2.0.1 it covers PostgreSQL 14 to 18.

**Rejected alternative:** dependency dashboard approval, which lists a new major in the Dependency Dashboard and opens its pull request only when ticked; it keeps the major visible, but differs from how `renovate.json` already keeps Node's image manual.

**Rejected alternative:** closing each major's pull request, after which Renovate skips only that major and proposes the next one.

The maintainer asked for no more pull requests for PostgreSQL majors; choosing this rule over the alternatives and the reason from the image's layout come from the coding agent's reading, which is why the evidence is inferred.

## Only the frontend is reachable from outside the cluster, at a port or through the deployment's Ingress

**Id:** 7a3ac308-5791-481d-a83e-34540a1c58be
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** a proposal from the home network's planning, decided by the maintainer on 2026-11-12; the same planning, decided by the maintainer on 2027-01-01; the planning of the sign-in, 2027-01-01
**See:** hosting.md#the-chart-has-fixed-names-two-values-and-one-secret — b502b030-c0d4-4e30-a029-2373ba15ae07 — as of 2027-01-01
**See:** hosting.md#nginx-serves-the-frontend-and-forwards-each-callers-own-credentials — 76ee4852-6242-4379-b010-b3ae989f526d — as of 2027-01-01

The frontend's Service is internal unless `frontend.nodePort` is set, and the backend's and PostgreSQL's are always internal.
The home network puts its own Ingress with HTTPS and a name in front of the frontend's Service.
The browser extension's address in the cluster is the frontend's origin, whose nginx forwards `/rpc` with the extension's token to the backend, and the daily price fill calls the backend inside the cluster.

**Reason:** the frontend's address reaches the whole API already, so a second way in to the backend adds an exposed port and a value but nothing else.

**Reason:** the port stays possible, so that a release does not close the address a deployment still uses.

**Rejected alternative:** a NodePort for the backend as well, which the extension would reach with its own token.

**Rejected alternative:** an Ingress in the chart, whose name and certificate belong to the deployment.

## The backend refuses calls without oRPC's CSRF header

**Id:** 0a87e21c-523d-4d8d-a884-11319bdb7b95
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** a security review in the home network's planning, accepted by the maintainer on 2027-01-01; a test of oRPC 1.17.4 with a made-up handler, 2027-01-01; the planning of the sign-in, 2027-01-01
**See:** hosting.md#nginx-serves-the-frontend-and-forwards-each-callers-own-credentials — 76ee4852-6242-4379-b010-b3ae989f526d — as of 2027-01-01
**See:** hosting.md#only-the-frontend-is-reachable-from-outside-the-cluster-at-a-port-or-through-the-deployments-ingress — 7a3ac308-5791-481d-a83e-34540a1c58be — as of 2027-01-01

oRPC's `SimpleCsrfProtectionHandlerPlugin` refuses every call without the header `X-CSRF-Token: orpc`, and its counterpart in the shared client sends it for the frontend and the extension.

**Reason:** the browser adds the session's cookie to requests that another page starts, and the cookie's `SameSite=Strict` stops only other sites, while every application below the home network's domain counts as the same site.
Another origin cannot send the header, because the browser asks the backend first and gets no permission.

**Consequence:** an extension older than this protection is refused until Firefox updates it.

**Consequence:** the header's value is no secret, so it replaces no login.

## nginx serves the frontend and forwards each caller's own credentials

**Id:** 76ee4852-6242-4379-b010-b3ae989f526d
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer in the planning of the sign-in, 2027-01-01
**See:** sign-in.md#the-finance-tracker-checks-the-sign-in-itself — 38c7c6fc-25a8-41cf-b18a-365814e5e00b — as of 2027-01-01
**See:** sign-in.md#the-first-password-needs-the-api-token-and-a-forgotten-one-is-removed-in-the-database — b80d7472-ca00-4693-9180-97d470b8b501 — as of 2027-01-01

The frontend's image serves its production build on the official nginx image, which proxies `/rpc` and `/logos` to the backend unchanged, as the dev server does during development.
The page carries the session's cookie, and the browser extension and the price fill send the API token, which neither nginx nor the frontend's container knows.
nginx forbids other pages to embed the frontend with `frame-ancestors 'none'`.

**Reason:** the frontend signs its user in, and the page's logos, loaded as `<img>`, carry the cookie where they could carry no bearer header.

**Reason:** the extension and the price fill sent the API token already, so neither changed.

**Rejected alternative:** nginx adding the API token to every request, as until the sign-in, which gives all data to whoever reaches the frontend.

**Rejected alternative:** the backend serving the frontend itself, which saves the image and nginx but adds hand-written static file serving to the backend.

**Consequence:** the extension's popup needs the API token, which nginx replaced before whatever stood there.

**Consequence:** a second image, and nginx's configuration as one more language.
