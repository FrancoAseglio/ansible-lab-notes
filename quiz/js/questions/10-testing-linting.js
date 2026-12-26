window.Quiz.questionData.push({
  "id": "testing-linting",
  "title": "Testing and linting",
  "short": "Testing & linting",
  "description": "Lab 10: syntax checks, ansible-lint and --fix, smoke tests, idempotence checks and a CI script.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Syntax check",
      "assessmentArea": "repo-recall",
      "source": "10-testing-linting/broken/syntax.yml",
      "prompt": "`--syntax-check` reports `conflicting action statements: ansible.builtin.apt, notfiy`. What is wrong?",
      "options": [
        "Two tasks have the same name",
        "The handler is missing",
        "The apt module is not installed",
        "`notify` is misspelled, so Ansible reads `notfiy` as a second module on the same task"
      ],
      "correct": 3,
      "explanation": "Any key Ansible does not know as a task keyword is taken as an action. The same message appears when module arguments are not indented under the module."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "category": "Fresh servers",
      "assessmentArea": "repo-recall",
      "source": "10-testing-linting/README.md",
      "prompt": "A task notifies a handler that does not exist. `--syntax-check` and `ansible-lint` both catch it.",
      "correct": false,
      "explanation": "Neither does. The error only appears when the task reports a change, which happens on a fresh server and never again. Only a run on new servers (what Molecule does) finds it."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "ansible-lint",
      "assessmentArea": "fundamentals",
      "source": "10-testing-linting/README.md",
      "prompt": "Match each ansible-lint rule with the problem it reports:",
      "pairs": [
        {
          "left": "`fqcn`",
          "right": "`apt:` instead of `ansible.builtin.apt:`"
        },
        {
          "left": "`no-changed-when`",
          "right": "A command that always reports changed"
        },
        {
          "left": "`package-latest`",
          "right": "Packages that upgrade on every run"
        },
        {
          "left": "`risky-file-permissions`",
          "right": "A file written without `mode:`"
        },
        {
          "left": "`no-free-form`",
          "right": "`name=nginx state=present` as one string"
        }
      ],
      "explanation": "The `production` profile, set in `.ansible-lint`, enables all of these."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "ansible-lint",
      "assessmentArea": "repo-recall",
      "source": "10-testing-linting/README.md",
      "prompt": "After `ansible-lint --fix broken/tidy.yml`, four findings remain. Why can't `--fix` handle them?",
      "options": [
        "They are only warnings",
        "They need a decision: a play name, `present` instead of `latest`, a file mode, and whether a command changes anything",
        "`--fix` only handles YAML formatting",
        "They need a newer ansible-lint"
      ],
      "correct": 1,
      "explanation": "Autofix handles mechanical rewrites (FQCN, free-form, `true`, Jinja spacing). Review its diff too: it can leave odd formatting."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "core": true,
      "category": "Idempotence",
      "assessmentArea": "fundamentals",
      "source": "10-testing-linting/ci.sh",
      "prompt": "A role ends with a task that sets nginx to `state: restarted`. Lint passes. Which `ci.sh` stage catches the problem?",
      "options": [
        "syntax",
        "lint",
        "idempotence: the second run reports `changed=1`",
        "verify"
      ],
      "correct": 2,
      "explanation": "Applying twice and requiring `changed=0` the second time catches restarts on every run, commands without `changed_when`, and timestamps in templates."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "category": "Smoke tests",
      "assessmentArea": "artifact-application",
      "source": "10-testing-linting/verify.yml",
      "prompt": "Write two tasks for a smoke test: read the services with `service_facts`, then `assert` that `nginx.service` is running, with a `fail_msg`.",
      "placeholder": "- name: Read the state of the services\n  ...",
      "checks": [
        {
          "label": "Uses service_facts",
          "pattern": "^\\s*(ansible\\.builtin\\.)?service_facts:"
        },
        {
          "label": "Uses assert",
          "pattern": "^\\s*(ansible\\.builtin\\.)?assert:\\s*$"
        },
        {
          "label": "Has a `that` list",
          "pattern": "^\\s*that:"
        },
        {
          "label": "Checks nginx.service is running",
          "pattern": "services\\[\\s*['\"]nginx\\.service['\"]\\s*\\]\\.state\\s*==\\s*['\"]running['\"]"
        },
        {
          "label": "Has a failure message",
          "pattern": "fail_msg:\\s*\\S"
        }
      ],
      "canonicalAnswer": "- name: Read the state of the services\n  ansible.builtin.service_facts:\n\n- name: Nginx is running\n  ansible.builtin.assert:\n    that:\n      - ansible_facts.services['nginx.service'].state == 'running'\n    fail_msg: \"nginx is not running on {{ inventory_hostname }}\"",
      "explanation": "Smoke tests check the result from outside, not the tasks. They also catch drift made by hand."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "core": true,
      "category": "Syntax check",
      "assessmentArea": "fundamentals",
      "source": "10-testing-linting/README.md",
      "prompt": "Write the command that checks `site.yml` for syntax errors without connecting to any server.",
      "placeholder": "ansible-playbook ...",
      "acceptedAnswers": [
        "ansible-playbook --syntax-check site.yml",
        "ansible-playbook site.yml --syntax-check"
      ],
      "canonicalAnswer": "ansible-playbook --syntax-check site.yml",
      "explanation": "The cheapest check, so it comes first in CI. It reports one error at a time."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Four checks",
      "assessmentArea": "fundamentals",
      "source": "10-testing-linting/README.md",
      "prompt": "Match each check with the question it answers:",
      "pairs": [
        {
          "left": "`--syntax-check`",
          "right": "Can Ansible read it?"
        },
        {
          "left": "`ansible-lint`",
          "right": "Is it well written?"
        },
        {
          "left": "A second run",
          "right": "Does it stop changing things?"
        },
        {
          "left": "A smoke test",
          "right": "Does the server do its job?"
        }
      ],
      "explanation": "Each check finds a different kind of mistake, so passing one says nothing about the others."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Smoke tests",
      "assessmentArea": "repo-recall",
      "source": "10-testing-linting/README.md",
      "prompt": "What is the difference between `site.yml` and `verify.yml` in Lab 10?",
      "options": [
        "`verify.yml` is a backup copy of `site.yml`",
        "`site.yml` says what to do; `verify.yml` checks what must be true afterwards",
        "`site.yml` is for app1 and `verify.yml` is for app2",
        "`verify.yml` checks the syntax of `site.yml`"
      ],
      "correct": 1,
      "explanation": "One describes the work, the other looks at the result: is nginx running, and does the page answer?"
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "core": true,
      "category": "Order of checks",
      "assessmentArea": "fundamentals",
      "source": "10-testing-linting/README.md",
      "prompt": "A CI script should run the syntax check and lint before the checks that need servers.",
      "correct": true,
      "explanation": "They take seconds and need no servers, so a simple typo is found before anything is touched."
    }
  ]
});
