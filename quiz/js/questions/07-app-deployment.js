window.Quiz.questionData.push({
  "id": "app-deployment",
  "title": "Deploying the app",
  "short": "App deployment",
  "description": "Lab 7: a multi-tier deployment with vendor repositories, checksums, a service account and rolling updates.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Packages",
      "assessmentArea": "repo-recall",
      "source": "07-app-deployment/roles/mongodb/tasks/main.yml",
      "prompt": "The `mongodb` role adds MongoDB's apt repository with `deb822_repository`. Why does it install `python3-debian` first?",
      "options": [
        "It provides the `apt` command",
        "It is needed to download the GPG key",
        "MongoDB needs it at runtime",
        "The `deb822_repository` module needs that Python library on the managed server"
      ],
      "correct": 3,
      "explanation": "Modules run on the server with its Python. A missing library fails with `python3-debian is not installed`, a common shape of error with Ansible modules."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Downloads",
      "assessmentArea": "artifact-application",
      "source": "07-app-deployment/roles/nodejs/tasks/main.yml",
      "prompt": "The `nodejs` role downloads Node.js with `get_url` and `checksum: sha256:https://nodejs.org/dist/v.../SHASUMS256.txt`. What does that checksum value do?",
      "options": [
        "Downloads the checksum file instead of Node.js",
        "Reads the expected hash from the published list and fails if the download does not match",
        "Makes the download faster",
        "Signs the file with the server's key"
      ],
      "correct": 1,
      "explanation": "Verifying against the vendor's published checksums protects against corrupted or tampered downloads. The role also maps the `architecture` fact to Node's naming (aarch64 → arm64)."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Privilege",
      "assessmentArea": "repo-recall",
      "source": "07-app-deployment/README.md",
      "prompt": "A task uses `become_user: items` (an unprivileged account) and fails with `Failed to set permissions on the temporary files Ansible needs to create when becoming an unprivileged user`. What fixes it in Lab 7?",
      "options": [
        "Adding `items` to the sudo group",
        "Setting `pipelining = False`",
        "Running the task as root instead",
        "Installing the `acl` package on the server"
      ],
      "correct": 3,
      "explanation": "Ansible hands its temporary module files from `ansible` to `items` with POSIX ACLs. Without `acl`, it cannot."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Idempotence",
      "assessmentArea": "repo-recall",
      "source": "07-app-deployment/roles/items_app/tasks/main.yml",
      "prompt": "The `items_app` role runs `npm ci` only when the code changed or when `node_modules/.package-lock.json` is missing, so an install interrupted by a failed run is retried next time.",
      "correct": true,
      "explanation": "\"Only when the previous task changed\" alone is fragile: after a failed run, the code is already copied and the install would never run again."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "Rolling update",
      "assessmentArea": "fundamentals",
      "source": "07-app-deployment/deploy.yml",
      "prompt": "Match each keyword in `deploy.yml` with its role in the rolling update:",
      "pairs": [
        {
          "left": "`serial: 1`",
          "right": "Run the whole play on one host before starting the next"
        },
        {
          "left": "`max_fail_percentage: 0`",
          "right": "Stop the rollout as soon as one host fails"
        },
        {
          "left": "`delegate_to: lb1`",
          "right": "Run a task on the load balancer on behalf of the app server"
        },
        {
          "left": "`creates:`",
          "right": "Skip the backup if that file already exists"
        }
      ],
      "explanation": "Together: back up once, drain one server, update it, check it, put it back, then the next."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "core": true,
      "category": "Rolling update",
      "assessmentArea": "repo-recall",
      "source": "07-app-deployment/README.md",
      "prompt": "Release 3 is deployed with `-e items_app_db_host=nosuchdb`. What does Lab 7 show afterwards?",
      "options": [
        "app1 failed its health check and stays marked `down` in nginx; app2 was never touched; the site still answers 200",
        "Ansible rolled app1 back to release 2 automatically",
        "The play skipped app1 and updated app2",
        "Both app servers broken and the site down"
      ],
      "correct": 0,
      "explanation": "The health check is part of the play, so a broken release stops at the first server. `post_tasks` did not run for app1, so it stays drained until fixed."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "Variables",
      "assessmentArea": "repo-recall",
      "source": "07-app-deployment/group_vars/all.yml",
      "prompt": "Lab 7 keeps `items_app_release` in `group_vars/all.yml` rather than passing it with `-e`, so that `site.yml` and `deploy.yml` always agree on which release should run.",
      "correct": true,
      "explanation": "A release passed with `-e` would be silently rolled back by the next run without it. It is in `all` (not `app`) because the backup play on db1 uses it too."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Rolling update",
      "assessmentArea": "fundamentals",
      "source": "07-app-deployment/README.md",
      "prompt": "What does `serial: 1` do in `deploy.yml`?",
      "options": [
        "Runs only the first task",
        "Finishes one server before starting the next",
        "Runs the playbook only once a day",
        "Deploys only release 1"
      ],
      "correct": 1,
      "explanation": "While one app server is being updated, the other keeps answering visitors."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "delegate_to",
      "assessmentArea": "artifact-application",
      "source": "07-app-deployment/README.md",
      "prompt": "During the update of `app1`, a task has `delegate_to: lb1` (written with `groups['lb']`). Why?",
      "options": [
        "`lb1` is updated at the same time",
        "`app1` has no internet access",
        "It copies the app to `lb1`",
        "The task is about `app1`, but the file it edits is on `lb1`"
      ],
      "correct": 3,
      "explanation": "Taking app1 out of the load balancer means editing the nginx configuration on lb1. The output shows it as `app1 -> lb1`."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Two playbooks and their parts",
      "assessmentArea": "repo-recall",
      "source": "07-app-deployment/README.md",
      "prompt": "Match each part of Lab 7 with its job:",
      "pairs": [
        {
          "left": "`site.yml`",
          "right": "Builds or repairs everything"
        },
        {
          "left": "`deploy.yml`",
          "right": "Releases a new version, one server at a time"
        },
        {
          "left": "The health check",
          "right": "Asks the app for an answer, to see if it really works"
        },
        {
          "left": "The load balancer",
          "right": "Shares the visitors between the app servers"
        }
      ],
      "explanation": "If the health check fails, the update stops, so a broken release never reaches the second server."
    }
  ]
});
