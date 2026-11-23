# Angular + Node.js + MongoDB — DevOps CI/CD Portfolio Project

A small full-stack Task Manager designed to demonstrate an end-to-end delivery pipeline:

- Angular 21 standalone frontend
- Node.js 24 + Express REST API
- MongoDB + Mongoose
- Multi-stage Docker build (one runtime container serves Angular and the API)
- Docker Compose for local development
- Jenkins declarative pipeline
- SonarQube configuration
- Trivy image/filesystem scanning
- Kubernetes manifests (API/UI, MongoDB StatefulSet, PVC, Services, Ingress)
- GitHub Actions CI workflow as an optional GitHub-native check

> This is a learning/portfolio baseline, not a hardened production reference architecture. For production, use managed MongoDB, TLS, external secrets, backups, resource sizing, network policies, image signing, and a dedicated ingress controller.

## Architecture

```text
Browser
  |
  v
Kubernetes Service / Ingress
  |
  v
Node.js + Express container (port 5000)
  |-- /api/*      -> REST API
  |-- /*          -> Angular static files
  |
  v
MongoDB Service (port 27017)
  |
  v
PersistentVolumeClaim
```

The Angular frontend and Express API are packaged into the same application image. MongoDB runs separately with persistent storage.

## Technology versions

- Angular 21 (LTS line at project creation)
- Node.js 24 LTS
- Express 5
- MongoDB 8
- Docker multi-stage build

Angular 21 supports Node.js 20.19+, 22.12+, and 24; check the official compatibility table before upgrading:
https://angular.dev/reference/versions

Node.js release status:
https://nodejs.org/en/about/previous-releases

## Repository layout

```text
angular-node-mongodb-devops/
├── client/                         # Angular application
│   ├── src/app/
│   │   ├── app.component.ts
│   │   ├── app.component.html
│   │   ├── app.component.css
│   │   └── task.service.ts
│   ├── src/index.html
│   ├── src/main.ts
│   ├── src/styles.css
│   ├── angular.json
│   ├── package.json
│   └── tsconfig*.json
├── nodeapi/                        # Express REST API
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── models/task.js
│   │   └── routes/tasks.js
│   ├── test/health.test.js
│   └── package.json
├── k8s/                            # Kubernetes resources
├── .github/workflows/ci.yml
├── Dockerfile
├── .dockerignore
├── .gitignore
├── docker-compose.yml
├── Jenkinsfile
├── sonar-project.properties
└── README.md
```

## 1. Run locally without Docker

Requirements: Node.js 24.x and MongoDB 8.x.

### Start MongoDB

If you have MongoDB locally, start it and use `mongodb://127.0.0.1:27017/taskmanager`.

Or start only MongoDB with Docker:

```bash
docker run -d --name taskmanager-mongo \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=taskadmin \
  -e MONGO_INITDB_ROOT_PASSWORD=change-this-local-password \
  mongo:8
```

For the local example above, create a database user or use a local MongoDB URI appropriate to your installation. The Compose option below is the easiest complete local setup.

### Install and run the API

```bash
cd nodeapi
npm install
MONGODB_URI="mongodb://127.0.0.1:27017/taskmanager" PORT=5000 npm run dev
```

### Install and run Angular

In a second terminal:

```bash
cd client
npm install
npm start
```

Angular dev server: http://localhost:4200

The development proxy forwards `/api` to `http://localhost:5000`.

## 2. Run the complete stack with Docker Compose

From the repository root:

```bash
cp .env.example .env
# Edit .env and replace the example passwords.
docker compose up --build -d
docker compose ps
docker compose logs -f app
```

Open http://localhost:5000

Test the API:

```bash
curl http://localhost:5000/api/health/live
curl http://localhost:5000/api/health/ready
curl http://localhost:5000/api/tasks
```

Stop:

```bash
docker compose down
```

Keep MongoDB data:

```bash
docker compose down
```

Delete MongoDB data too (destructive):

```bash
docker compose down -v
```

## 3. Build and run the Docker image manually

```bash
docker build -t task-manager:dev .
docker run --rm -p 5000:5000 \
  -e MONGODB_URI="mongodb://host.docker.internal:27017/taskmanager" \
  task-manager:dev
```

On Linux, `host.docker.internal` may need `--add-host=host.docker.internal:host-gateway`.

## 4. GitHub setup

Create an empty repository on GitHub, for example `angular-node-mongodb-devops`.

```bash
git init
git add .
git commit -m "Initial full-stack DevOps project"
git branch -M main
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/angular-node-mongodb-devops.git
git push -u origin main
```

Do not commit `.env`, passwords, kubeconfig files, or registry credentials. `.gitignore` excludes local secrets.

Suggested GitHub repository description:

> Full-stack Angular, Node.js and MongoDB application with Docker, Jenkins CI/CD, SonarQube, Trivy and Kubernetes deployment.

## 5. Jenkins setup

### Jenkins prerequisites

Install/configure these Jenkins plugins (names can vary by Jenkins distribution/version):

- Pipeline
- Git
- Credentials Binding
- Docker Pipeline (if using `docker.withRegistry`)
- SonarQube Scanner (if using the optional Sonar stage)
- Kubernetes CLI (optional; this example uses `withCredentials` with a Secret file)

The Jenkins agent must have:
- Git
- Node.js 24 and npm
- Docker CLI and access to a Docker daemon
- Trivy
- kubectl
- Network access to GitHub, Docker Hub, SonarQube and the Kubernetes API

Do not assume that installing a Jenkins plugin installs the corresponding CLI binary on the agent.

### Configure Jenkins credentials

Create the following credentials in **Manage Jenkins → Credentials**:

| Credential ID | Type | Contents |
|---|---|---|
| `dockerhub-creds` | Username with password | Docker Hub username and access token |
| `kubeconfig` | Secret file | Kubeconfig for the target cluster |
| `mongodb-k8s-secret` | Secret file | Kubernetes Secret YAML containing MongoDB username, password and URI |

Edit the environment values at the top of `Jenkinsfile`:
- `DOCKER_IMAGE`: your Docker Hub image, e.g. `yourdockerhubuser/angular-node-mongodb-devops`
- `SONARQUBE_SERVER`: Jenkins SonarQube server configuration name (default `sonarqube`)
- `SONAR_PROJECT_KEY`: unique SonarQube project key

Configure a SonarQube server and token in Jenkins if you want the Sonar stage to run. The pipeline skips that stage when `RUN_SONAR` is `false`.

### Pipeline stages

1. Checkout
2. Install dependencies
3. Backend tests
4. Dependency audit
5. SonarQube analysis (optional)
6. Docker image build
7. Trivy image scan
8. Push image (main branch only)
9. Deploy to Kubernetes (main branch only)

Create a Multibranch Pipeline or Pipeline job pointing to this GitHub repository. A Multibranch Pipeline is recommended for branch/PR workflows.

**Important Jenkins agent note:** This Jenkinsfile expects the tools above to be installed on the agent. If Jenkins runs in Docker, mount/provide Docker access safely; mounting `/var/run/docker.sock` gives the container powerful control over the host.

## 6. Kubernetes deployment

Requirements:
- A working Kubernetes cluster and `kubectl`
- A default StorageClass or a manually provisioned PersistentVolume
- An Ingress controller if you enable the Ingress resource
- A pushed image available to the cluster

### Configure secrets and image

For a manual deployment, edit `k8s/secret.yaml` with a strong MongoDB password and apply it locally; never commit real credentials. For Jenkins, create a **Secret file** credential named `mongodb-k8s-secret` containing the completed Kubernetes Secret YAML. The pipeline applies that credential file, not the sample manifest in Git. For production, prefer External Secrets, Sealed Secrets, Vault, or your cloud provider's secret manager.

Edit `k8s/deployment.yaml` and replace:
`YOUR_DOCKERHUB_USERNAME/angular-node-mongodb-devops:latest`

### Apply manifests

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/mongodb.yaml
kubectl apply -f k8s/service.yaml
kubectl apply -f k8s/deployment.yaml
```

Wait for MongoDB and application:

```bash
kubectl -n task-manager rollout status statefulset/mongodb
kubectl -n task-manager rollout status deployment/task-manager
kubectl -n task-manager get pods,svc,pvc
```

For local access without Ingress:

```bash
kubectl -n task-manager port-forward svc/task-manager 5000:5000
```

Open http://localhost:5000

### Ingress (optional)

Install an Ingress controller, edit the host in `k8s/ingress.yaml`, then:

```bash
kubectl apply -f k8s/ingress.yaml
```

## 7. Useful Kubernetes troubleshooting

```bash
kubectl -n task-manager get all
kubectl -n task-manager describe pod POD_NAME
kubectl -n task-manager logs deployment/task-manager
kubectl -n task-manager logs statefulset/mongodb
kubectl -n task-manager get events --sort-by=.metadata.creationTimestamp
kubectl -n task-manager describe pvc mongodb-data
```

Common causes of `Pending` MongoDB pods: no default StorageClass, insufficient storage, or incompatible access mode.

## 8. Suggested portfolio enhancements

After the baseline works, add these in order:

1. Add backend integration tests using a disposable MongoDB service in CI.
2. Add Angular unit tests and coverage gates.
3. Add a SonarQube quality gate and fail the build when it is not met.
4. Store versioned build artifacts in Nexus (for npm packages) or use Nexus Docker hosted registry.
5. Add Helm charts and environment-specific values for dev/staging/prod.
6. Add HPA, PodDisruptionBudget, NetworkPolicies and resource dashboards.
7. Add image signing (Cosign), SBOM generation and deployment verification.
8. Add Argo CD for GitOps deployment.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health/live` | Liveness probe |
| GET | `/api/health/ready` | Readiness probe including MongoDB |
| GET | `/api/tasks` | List tasks |
| POST | `/api/tasks` | Create task |
| PATCH | `/api/tasks/:id` | Update title/completion |
| DELETE | `/api/tasks/:id` | Delete task |

## Notes

- The frontend is served by Express in production, so one application container and one Kubernetes Service are sufficient.
- Angular development uses port 4200; the production container listens on port 5000.
- `npm install` is used initially because lockfiles are not included in this source archive. After the first successful install in each package, commit the generated `package-lock.json` files and change CI/Docker install commands to `npm ci` for reproducible builds.
- Review all dependency versions and security advisories before production use.
