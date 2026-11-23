pipeline {
  agent { label 'docker' }

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
  }

  environment {
    DOCKER_IMAGE = 'YOUR_DOCKERHUB_USERNAME/angular-node-mongodb-devops'
    DOCKER_CREDENTIALS = 'dockerhub-creds'
    KUBECONFIG_CREDENTIALS = 'kubeconfig'
    MONGO_SECRET_CREDENTIALS = 'mongodb-k8s-secret'
    K8S_NAMESPACE = 'task-manager'
    SONARQUBE_SERVER = 'sonarqube'
    SONAR_PROJECT_KEY = 'angular-node-mongodb-devops'
    RUN_SONAR = 'false'
    IMAGE_TAG = "${BUILD_NUMBER}"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        script {
          env.GIT_SHORT = sh(script: 'git rev-parse --short=8 HEAD', returnStdout: true).trim()
          env.IMAGE_TAG = "${BUILD_NUMBER}-${env.GIT_SHORT}"
        }
      }
    }

    stage('Install dependencies') {
      steps {
        sh '''
          set -eux
          cd nodeapi && npm install
          cd ../client && npm install
        '''
      }
    }

    stage('Backend tests and checks') {
      steps {
        sh '''
          set -eux
          cd nodeapi
          npm test
          npm run lint
          npm audit --audit-level=high
        '''
      }
    }

    stage('Angular build') {
      steps {
        sh '''
          set -eux
          cd client
          npm run build
        '''
      }
    }

    stage('SonarQube analysis') {
      when { expression { return env.RUN_SONAR == 'true' } }
      steps {
        withSonarQubeEnv("${SONARQUBE_SERVER}") {
          sh '''
            sonar-scanner \
              -Dsonar.projectKey="${SONAR_PROJECT_KEY}" \
              -Dsonar.sources=client/src,nodeapi/src \
              -Dsonar.exclusions=**/node_modules/**,**/dist/**
          '''
        }
      }
    }

    stage('Build container image') {
      steps {
        sh '''
          docker build --pull \
            -t "${DOCKER_IMAGE}:${IMAGE_TAG}" \
            -t "${DOCKER_IMAGE}:latest" .
        '''
      }
    }

    stage('Trivy image scan') {
      steps {
        sh '''
          trivy image --exit-code 1 --severity HIGH,CRITICAL \
            --ignore-unfixed "${DOCKER_IMAGE}:${IMAGE_TAG}"
        '''
      }
    }

    stage('Push image') {
      when { branch 'main' }
      steps {
        withCredentials([usernamePassword(
          credentialsId: "${DOCKER_CREDENTIALS}",
          usernameVariable: 'REGISTRY_USER',
          passwordVariable: 'REGISTRY_PASSWORD'
        )]) {
          sh '''
            echo "$REGISTRY_PASSWORD" | docker login -u "$REGISTRY_USER" --password-stdin
            docker push "${DOCKER_IMAGE}:${IMAGE_TAG}"
            docker push "${DOCKER_IMAGE}:latest"
            docker logout
          '''
        }
      }
    }

    stage('Deploy to Kubernetes') {
      when { branch 'main' }
      steps {
        withCredentials([
          file(credentialsId: "${KUBECONFIG_CREDENTIALS}", variable: 'KUBECONFIG_FILE'),
          file(credentialsId: "${MONGO_SECRET_CREDENTIALS}", variable: 'MONGO_SECRET_FILE')
        ]) {
          sh '''
            export KUBECONFIG="$KUBECONFIG_FILE"
            kubectl apply -f k8s/namespace.yaml
            # Secret YAML is supplied from Jenkins Secret File credentials, not stored in Git.
            kubectl apply -f "$MONGO_SECRET_FILE"
            kubectl apply -f k8s/mongodb.yaml
            kubectl apply -f k8s/service.yaml
            kubectl -n "${K8S_NAMESPACE}" rollout status statefulset/mongodb --timeout=240s
            sed "s|IMAGE_PLACEHOLDER|${DOCKER_IMAGE}:${IMAGE_TAG}|g" k8s/deployment.yaml | kubectl apply -f -
            kubectl -n "${K8S_NAMESPACE}" rollout status deployment/task-manager --timeout=180s
          '''
        }
      }
    }
  }

  post {
    always {
      sh 'docker image prune -f || true'
      deleteDir()
    }
    success {
      echo "Pipeline completed successfully."
    }
    failure {
      echo "Pipeline failed. Review the stage logs."
    }
  }
}
