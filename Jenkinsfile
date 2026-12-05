/* Jenkinsfile — Ciago OS portfolio CI (Jenkins on the dev VM).
   Runs the same checks the GitHub Actions deploy workflow runs,
   minus the Cloudflare deploy (that still goes through GitHub Actions).
   Agent: the Jenkins built-in node (this VM). Node 20 is the pipeline
   runtime (same as GitHub Actions); the repo also keeps a local Node 20
   binary at ~/workspace/tools/node20/bin/node for reference. */
pipeline {
  agent any
  options {
    timestamps()
    // Keep the last 10 builds.
    buildDiscarder(logRotator(numToKeepStr: '10'))
  }
  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }
    stage('Validate JSON') {
      steps {
        sh '''
          set -e
          for f in data/*.json; do node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" "$f"; done
          echo "JSON OK"
        '''
      }
    }
    stage('Syntax check') {
      steps {
        sh '''
          set -e
          node --check js/app.js
          node --check scripts/kv-worker.js
          node --check tests/test.js
          echo "syntax OK"
        '''
      }
    }
    stage('Tests (Node 24)') {
      steps {
        sh 'node --test tests/test.js'
      }
    }
    stage('Tests (Node 20 — pipeline runtime)') {
      steps {
        sh '''
          if [ -x /home/hatch/workspace/tools/node20/bin/node ]; then
            /home/hatch/workspace/tools/node20/bin/node --test tests/test.js
          else
            echo "Node 20 binary not found on this agent — skipping (Node 24 already ran)"
          fi
        '''
      }
    }
  }
  post {
    success {
      echo 'Ciago OS CI green.'
    }
    failure {
      echo 'Ciago OS CI FAILED — see the failing stage above.'
    }
  }
}
