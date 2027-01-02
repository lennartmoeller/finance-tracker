# Hosting

The backend answers only requests that carry a session's cookie or `API_TOKEN` as bearer token, except for the procedures that [sign the user in](./sign-in.md).
The frontend's nginx forwards both unchanged.
The browser extension sends its requests, with the API token entered in its popup, to the address entered there: the frontend's origin or the backend's port.
`ORIGIN` tells the backend the address users open, which passkeys are checked against.

## Docker Compose on the user's machine, for tests

```mermaid
flowchart LR
  subgraph machine["The user's machine"]
    subgraph compose["Docker Compose"]
      migrate["Migrate container,<br/>the backend's image,<br/>done before the backend starts"]
      backend["Backend container,<br/>127.0.0.1:3000"]
      frontend["Frontend container, nginx,<br/>127.0.0.1:8080"]
      postgres[("PostgreSQL container,<br/>127.0.0.1:5432,<br/>data in a volume")]
    end
    page["Frontend in a browser"]
    extension["Browser extension in Firefox"]
  end
  migrate -- "pgschema brings the database to schema.sql,<br/>planning in the database pgschema_plan" --> postgres
  page -- "the build's files,<br/>index.html for every other path" --> frontend
  extension -- "/rpc with API_TOKEN" --> frontend
  frontend -- "/rpc and /logos" --> backend
  backend --> postgres
```

During development, the frontend's dev server takes nginx's place, and `ORIGIN` names its address.

## The K3s cluster of the home network, in production

```mermaid
flowchart LR
  subgraph lan["LAN"]
    page["Frontend in a browser"]
    extension["Browser extension in Firefox"]
  end
  subgraph namespace["The Helm release's namespace"]
    secret[/"Secret finance-tracker:<br/>API_TOKEN, LOGO_DEV_SECRET_KEY,<br/>POSTGRES_PASSWORD"/]
    frontend["Deployment frontend, nginx,<br/>ClusterIP Service, or NodePort<br/>Service on port frontend.nodePort"]
    subgraph backendpod["Deployment backend, one pod, replaced by Recreate"]
      migrate["Init container migrate,<br/>the backend's image"]
      backend["Container backend,<br/>ClusterIP Service"]
    end
    postgres[("StatefulSet postgres,<br/>ClusterIP Service,<br/>1 GiB volume from a claim template")]
    cron["CronJob price-fill,<br/>daily at 01:00 Europe/Berlin"]
  end
  page -- "the deployment's Ingress, or node address<br/>and NodePort, the build's files,<br/>index.html for every other path" --> frontend
  extension -- "/rpc with API_TOKEN at the same address" --> frontend
  frontend -- "/rpc and /logos" --> backend
  migrate -- "pgschema brings the database to schema.sql,<br/>before the backend starts" --> postgres
  backend --> postgres
  cron -- "price.fill with API_TOKEN" --> backend
  secret -.-> backendpod & postgres & cron
```

The chart [`chart/`](../../chart/) deploys one release per namespace under fixed resource names.
A deployment must set `origin`, the address users open, and can set `frontend.nodePort`, without which the frontend's Service is internal and the deployment brings its own Ingress to it.
It reads the Secret `finance-tracker`, which the deployment provides; the backend's database URL holds `POSTGRES_PASSWORD` unescaped, so it must be URL-safe.
A NetworkPolicy admits connections to PostgreSQL only from the backend's pod, so the frontend's Service is the one way into the release from outside the cluster.

## Releases

```mermaid
flowchart LR
  pr["Pull request:<br/>Quality and Images checks"]
  merge["Squash merge to main"]
  maintainer["Maintainer"]
  action["lennartmoeller/<br/>release-from-conventional-commits"]
  subgraph actions["GitHub Actions"]
    tag["Release commit with the version in<br/>Chart.yaml and the extension's package.json,<br/>tag v‹version›"]
    images["Build the images"]
    chart["Package the chart"]
    extension["Build and sign the extension"]
    release["GitHub release:<br/>XPI and updates.json"]
  end
  ghcr[("ghcr.io")]
  amo["addons.mozilla.org,<br/>unlisted"]
  firefox["Installed extension in Firefox"]
  cluster["The home network's cluster"]
  pr --> merge -- "subjects since the last v-tag" --> action
  maintainer -- "manual run of release.yml on main" --> action
  action -- "next version" --> tag
  tag --> images -- "finance-tracker-backend,<br/>finance-tracker-frontend" --> ghcr
  images --> chart -- "charts/finance-tracker" --> ghcr
  tag --> extension -- "build and its sources" --> amo -- "signed XPI" --> extension
  chart & extension --> release
  firefox -- "updates.json of the latest release, daily" --> release
  cluster -- "chart and images of a version" --> ghcr
```

A manual run of [`release.yml`](../../.github/workflows/release.yml) on `main` releases all artifacts under one version, which `lennartmoeller/release-from-conventional-commits` computes from the Conventional Commit subjects since the last `v*` tag; the action commits that version through the repository's deploy key and tags it, and every artifact is built from the tag.
