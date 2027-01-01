pipeline {
  agent any

  // Looks for new commits every two minutes. A webhook can't reach Jenkins on a laptop.
  triggers {
    pollSCM('H/2 * * * *')
  }

  // Two deployments at once could finish in the wrong order.
  options {
    disableConcurrentBuilds()
  }

  environment {
    // Jenkins often starts without the folders that ansible-playbook is installed in.
    PATH = "/opt/homebrew/bin:/usr/local/bin:${env.HOME}/.local/bin:${env.PATH}"
    DOCKER_BIN = '/usr/local/bin/docker'

    IMAGE_REPO = 'akhilballa112/chat-app'

    // The cluster to deploy to. Never the "current" one, which could be any cluster.
    KUBE_CONTEXT = 'minikube'

    CLOUDINARY_CLOUD_NAME = 'dc5tnb82m'
  }

  stages {

    stage('Checkout') {
      steps {
        checkout scm
        script {
          // Every commit gets its own tag, so Kubernetes can tell that the image changed.
          env.IMAGE_TAG = sh(script: 'git rev-parse --short=12 HEAD', returnStdout: true).trim()
          env.FRONTEND_IMAGE = "${env.IMAGE_REPO}:frontend-${env.IMAGE_TAG}"
          env.BACKEND_IMAGE = "${env.IMAGE_REPO}:backend-${env.IMAGE_TAG}"
        }
        echo "Building commit ${env.IMAGE_TAG}"
      }
    }

    stage('Prepare Docker Login') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'docker-hub-creds',
                                          usernameVariable: 'DOCKER_USER',
                                          passwordVariable: 'DOCKER_PASS')]) {

          script {
            env.DOCKER_BUILD_CONFIG = "${env.WORKSPACE}/.docker-temp"
          }

          sh '''
            rm -rf "${DOCKER_BUILD_CONFIG}"
            mkdir -p "${DOCKER_BUILD_CONFIG}"

            cat > "${DOCKER_BUILD_CONFIG}/config.json" <<'JSON'
{
  "auths": {
    "https://index.docker.io/v1/": {}
  },
  "credsStore": ""
}
JSON

            echo "Logging in to Docker Hub..."
            printf "%s" "$DOCKER_PASS" | "$DOCKER_BIN" --config "${DOCKER_BUILD_CONFIG}" login --username "$DOCKER_USER" --password-stdin
            echo "Docker login successful."
          '''
        }
      }
    }

    stage('Build Frontend Image') {
      steps {
        dir('client') {
          sh '''
            echo "Building frontend image: ${FRONTEND_IMAGE}"
            "$DOCKER_BIN" --config "${DOCKER_BUILD_CONFIG}" build --build-arg REACT_APP_CLOUDINARY_CLOUD_NAME="${CLOUDINARY_CLOUD_NAME}" -t "${FRONTEND_IMAGE}" -t "${IMAGE_REPO}:frontend" .
          '''
        }
      }
    }

    stage('Build Backend Image') {
      steps {
        dir('server') {
          sh '''
            echo "Building backend image: ${BACKEND_IMAGE}"
            "$DOCKER_BIN" --config "${DOCKER_BUILD_CONFIG}" build -t "${BACKEND_IMAGE}" -t "${IMAGE_REPO}:backend" .
          '''
        }
      }
    }

    stage('Push Images to Docker Hub') {
      when { expression { env.GIT_BRANCH in ['main', 'origin/main'] } }
      steps {
        withCredentials([usernamePassword(credentialsId: 'docker-hub-creds',
                                          usernameVariable: 'DOCKER_USER',
                                          passwordVariable: 'DOCKER_PASS')]) {

          sh '''
            echo "Ensuring login before push..."
            printf "%s" "$DOCKER_PASS" | "$DOCKER_BIN" --config "${DOCKER_BUILD_CONFIG}" login --username "$DOCKER_USER" --password-stdin

            for image in "${FRONTEND_IMAGE}" "${BACKEND_IMAGE}" "${IMAGE_REPO}:frontend" "${IMAGE_REPO}:backend"; do
              echo "Pushing ${image}"
              "$DOCKER_BIN" --config "${DOCKER_BUILD_CONFIG}" push "${image}"
            done

            "$DOCKER_BIN" --config "${DOCKER_BUILD_CONFIG}" logout || true
          '''
        }
      }
    }

    stage('Deploy to Kubernetes') {
      when { expression { env.GIT_BRANCH in ['main', 'origin/main'] } }
      steps {
        // Waits until the new containers are ready. The old ones keep running until then.
        sh '''
          ansible-playbook -i inventory-k8 playbook-k8.yml \
            -e kube_context="${KUBE_CONTEXT}" -e image_repo="${IMAGE_REPO}" -e image_tag="${IMAGE_TAG}"
        '''
      }
    }
  }

  post {
    always {
      // Holds the Docker Hub login, so it is removed even when a stage fails.
      sh 'rm -rf "${WORKSPACE}/.docker-temp"'
    }
    success {
      echo "Finished commit ${env.IMAGE_TAG}"
    }
  }
}
