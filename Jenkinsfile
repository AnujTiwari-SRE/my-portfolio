/* Jenkinsfile — Ciago OS portfolio CI (Jenkins on the dev VM).
   Runs the same checks the GitHub Actions deploy workflow runs,
   minus the Cloudflare deploy (that still goes through GitHub Actions).
   Jenkins is CI only, never CD.
   Optional security stages mirror .github/workflows/security.yml:
   SonarQube runs only when SONAR_HOST_URL is set in the job
   environment (plus SONAR_TOKEN, e.g. via credentials binding);
   OWASP ZAP baseline runs only when ZAP_BASELINE=true and needs
   Docker on the agent. Both are skipped cleanly otherwise.
   Sonar correction (Anuj, 2026-12-30): shared private server on
   his OCI VM (127.0.0.1:19001), project ciago-os-portfolio exists;
   never point SONAR_HOST_URL at a Cloudflare Access email/OTP
   hostname (breaks the scanner) — Route 1 is a VM-local scan.
   Sonar status UNKNOWN until the first real scan.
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
    stage('SonarQube (optional)') {
      when { expression { return env.SONAR_HOST_URL?.trim() } }
      steps {
        sh '''
          if command -v sonar-scanner > /dev/null 2>&1; then
            # Token via SONAR_TOKEN env (scanner reads it natively) —
            # never as a -D argument, which is visible in ps (audit 2027-01-01).
            sonar-scanner -Dsonar.host.url="$SONAR_HOST_URL"
          else
            echo "SONAR_HOST_URL is set but sonar-scanner is not installed on this agent — skipping scan"
          fi
        '''
      }
    }
    stage('OWASP ZAP baseline (optional)') {
      when { environment name: 'ZAP_BASELINE', value: 'true' }
      steps {
        sh '''
          set +e
          rm -rf /tmp/ciago-preview && mkdir -p /tmp/ciago-preview
          cp index.html /tmp/ciago-preview/
          cp -r css js data /tmp/ciago-preview/
          cp -r public/. /tmp/ciago-preview/
          (cd /tmp/ciago-preview && python3 -m http.server 18080 --bind 127.0.0.1 > /tmp/ciago-preview.log 2>&1 & echo $! > /tmp/ciago-preview.pid)
          for i in $(seq 1 30); do
            curl -fsS http://127.0.0.1:18080/ > /dev/null && break
            sleep 1
          done
          # Dedicated report dir, world-writable: the ZAP container
          # user cannot write into the workspace root (proven in
          # GitHub Actions run 52774039093, AccessDeniedException).
          mkdir -p zap-out && chmod 777 zap-out
          docker run --rm --network host -v "$WORKSPACE/zap-out:/zap/wrk/:rw" \
            ghcr.io/zaproxy/zaproxy:2.17.1@sha256:fe2488fefce791fb4cb8588a19b0a3b055f50c66fb6fb729e0f91e3a2c9d88d8 \
            zap-baseline.py -t http://127.0.0.1:18080 \
              -r zap-report.html -J zap-report.json
          code=$?
          kill "$(cat /tmp/ciago-preview.pid)" 2>/dev/null
          echo "zap-baseline exit code: $code (0 clean, 2 warnings only, 1 High-risk FAIL alerts)"
          [ "$code" = "0" ] || [ "$code" = "2" ]
        '''
      }
      post {
        always {
          archiveArtifacts artifacts: 'zap-out/zap-report.html,zap-out/zap-report.json', allowEmptyArchive: true
        }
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
