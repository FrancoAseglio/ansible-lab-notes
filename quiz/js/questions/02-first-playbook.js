window.Quiz.questionData.push({
  "id": "first-playbook",
  "title": "The first playbook",
  "short": "First playbook",
  "description": "Lab 2: plays and tasks, the recap, check mode on fresh servers, tags, --limit and failing hosts.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Check mode",
      "assessmentArea": "repo-recall",
      "source": "02-first-playbook/README.md",
      "prompt": "On a fresh server, `ansible-playbook site.yml --check` fails with `No package matching 'nginx' is available`. Why?",
      "options": [
        "nginx does not exist for Ubuntu 24.04",
        "Check mode needs root",
        "`update_cache: true` does not really run in check mode, so the empty package cache has no nginx",
        "The inventory is wrong"
      ],
      "correct": 2,
      "explanation": "Check mode cannot predict tasks that depend on changes made by earlier tasks. It is most useful on servers that are already configured."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "core": true,
      "category": "Idempotence",
      "assessmentArea": "repo-recall",
      "source": "02-first-playbook/README.md",
      "prompt": "The second run of `site.yml` in Lab 2 reports `changed=0` on every host.",
      "correct": true,
      "explanation": "Every module found the server already in the desired state. If a second run changes something, that task is a bug."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "Running part of a playbook",
      "assessmentArea": "fundamentals",
      "source": "02-first-playbook/README.md",
      "prompt": "Match each option with what it selects:",
      "pairs": [
        {
          "left": "`--limit app1`",
          "right": "Only these hosts"
        },
        {
          "left": "`--tags content`",
          "right": "Only tasks with these tags"
        },
        {
          "left": "`--start-at-task \"<name>\"`",
          "right": "Skip every task before the named one"
        },
        {
          "left": "`--skip-tags content`",
          "right": "Every task except those with these tags"
        }
      ],
      "explanation": "Useful for fixing one thing quickly; the full run remains the source of truth."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "Running part of a playbook",
      "assessmentArea": "repo-recall",
      "source": "02-first-playbook/README.md",
      "prompt": "Write the command that runs only the tasks tagged `content` in `site.yml`, and shows file differences.",
      "placeholder": "ansible-playbook ...",
      "acceptedAnswers": [
        "ansible-playbook site.yml --tags content --diff",
        "ansible-playbook site.yml --diff --tags content",
        "ansible-playbook site.yml -t content --diff",
        "ansible-playbook --tags content --diff site.yml"
      ],
      "canonicalAnswer": "ansible-playbook site.yml --tags content --diff",
      "explanation": "Only the tagged task runs, and the diff shows what it changes. In Lab 2 the `content` tag is on the home page task, so this is a quick way to repair a page someone edited by hand."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Failures",
      "assessmentArea": "fundamentals",
      "source": "02-first-playbook/README.md",
      "prompt": "One host fails a task in the middle of a play. What happens by default?",
      "options": [
        "Ansible retries the task three times",
        "The failure is ignored and recorded as `skipped`",
        "The whole playbook stops on every host",
        "That host is removed from the rest of the play; the other hosts carry on"
      ],
      "correct": 3,
      "explanation": "Failures are per host. The recap shows `failed=1` for that host, and you can rerun with `--limit` after fixing it."
    },
    {
      "type": "artifact",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Playbook structure",
      "assessmentArea": "artifact-application",
      "source": "02-first-playbook/site.yml",
      "prompt": "Write a playbook with one play named `Web servers` for the group `lb` that uses `become`, installs `nginx` with the apt module (updating the cache), and makes sure the `nginx` service is started and enabled.",
      "placeholder": "---\n- name: Web servers\n  ...",
      "checks": [
        {
          "label": "Play targets the `lb` group",
          "pattern": "^\\s*hosts:\\s*lb\\s*$"
        },
        {
          "label": "Uses become",
          "pattern": "^\\s*become:\\s*(true|yes)\\s*$"
        },
        {
          "label": "Has a tasks list",
          "pattern": "^\\s*tasks:\\s*$"
        },
        {
          "label": "Uses the apt module",
          "pattern": "^\\s*(ansible\\.builtin\\.)?apt:\\s*$"
        },
        {
          "label": "Installs nginx",
          "pattern": "name:\\s*nginx"
        },
        {
          "label": "Updates the cache",
          "pattern": "update_cache:\\s*(true|yes)"
        },
        {
          "label": "Uses the service module",
          "pattern": "^\\s*(ansible\\.builtin\\.)?(service|systemd_service|systemd):\\s*$"
        },
        {
          "label": "Service started",
          "pattern": "state:\\s*started"
        },
        {
          "label": "Service enabled",
          "pattern": "enabled:\\s*(true|yes)"
        }
      ],
      "canonicalAnswer": "---\n- name: Web servers\n  hosts: lb\n  become: true\n  tasks:\n    - name: Install nginx\n      ansible.builtin.apt:\n        name: nginx\n        update_cache: true\n\n    - name: Start nginx now and at boot\n      ansible.builtin.service:\n        name: nginx\n        state: started\n        enabled: true",
      "explanation": "A play maps hosts to tasks; each task calls one module with arguments that describe the desired state."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "From command to playbook",
      "assessmentArea": "artifact-application",
      "source": "02-first-playbook/README.md",
      "prompt": "Match each part of an ad-hoc command with the playbook line that replaces it:",
      "pairs": [
        {
          "left": "`ansible lb`",
          "right": "`hosts: lb`"
        },
        {
          "left": "`-b`",
          "right": "`become: true`"
        },
        {
          "left": "`-m apt`",
          "right": "`ansible.builtin.apt:`"
        },
        {
          "left": "`-a 'name=nginx'`",
          "right": "`name: nginx`, under the module"
        }
      ],
      "explanation": "A playbook says the same things as a command, in a file you can keep and run again."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Recap",
      "assessmentArea": "fundamentals",
      "source": "02-first-playbook/README.md",
      "prompt": "The recap says `lb1 : ok=4 changed=1`. What does it mean?",
      "options": [
        "4 tasks worked, and 1 of those 4 had to change something",
        "4 tasks worked and 1 more task changed something, so 5 ran",
        "4 tasks were skipped and 1 ran",
        "1 task failed after 4 worked"
      ],
      "correct": 0,
      "explanation": "`ok` includes the changed tasks. Failures have their own counter, `failed`."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Drift",
      "assessmentArea": "repo-recall",
      "source": "02-first-playbook/README.md",
      "prompt": "Someone edits the home page on `lb1` by hand. You run `site.yml` again. What happens?",
      "options": [
        "Nothing: Ansible only works on new servers",
        "Every task reports `changed`",
        "Only the home page task reports `changed`, and the page is put back",
        "The run fails because the file is different"
      ],
      "correct": 2,
      "explanation": "Ansible compares each task with the server and repairs only what does not match. This difference is called drift."
    }
  ]
});
