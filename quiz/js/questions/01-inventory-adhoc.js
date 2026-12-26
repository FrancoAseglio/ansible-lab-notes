window.Quiz.questionData.push({
  "id": "inventory-adhoc",
  "title": "Inventory and ad-hoc commands",
  "short": "Inventory & ad-hoc",
  "description": "Lab 1: ansible.cfg, inventory groups and patterns, command vs shell, become, check mode.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Configuration",
      "assessmentArea": "fundamentals",
      "source": "01-inventory-adhoc/ansible.cfg",
      "prompt": "In which order does Ansible look for its configuration file?",
      "options": [
        "`./ansible.cfg` only",
        "All of them, merged together",
        "`/etc/ansible/ansible.cfg`, `~/.ansible.cfg`, `./ansible.cfg`",
        "`$ANSIBLE_CONFIG`, `./ansible.cfg`, `~/.ansible.cfg`, `/etc/ansible/ansible.cfg`"
      ],
      "correct": 3,
      "explanation": "The first file found wins; files are not merged. That is why every lab is run from its own folder: its `ansible.cfg` is picked up."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "Patterns",
      "assessmentArea": "repo-recall",
      "source": "01-inventory-adhoc/README.md",
      "prompt": "With the lab inventory (lb1; app1, app2 in `app`; db1 in `db`; `backend` = app + db), match each pattern with the hosts it selects:",
      "pairs": [
        {
          "left": "`backend`",
          "right": "app1, app2, db1"
        },
        {
          "left": "`all:!db`",
          "right": "lb1, app1, app2"
        },
        {
          "left": "`app:&backend`",
          "right": "app1, app2"
        },
        {
          "left": "`*1`",
          "right": "lb1, app1, db1"
        }
      ],
      "explanation": "`:` is union, `:&` intersection, `:!` exclusion, and `*` a wildcard. `--list-hosts` shows the result without running anything."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Inventory",
      "assessmentArea": "artifact-application",
      "source": "01-inventory-adhoc/inventory.ini",
      "prompt": "What does this inventory section create?",
      "code": "[backend:children]\napp\ndb",
      "options": [
        "A variable `backend` with the value `app db`",
        "A host `backend` with two aliases",
        "Two hosts called `app` and `db`",
        "A group `backend` whose members are the groups `app` and `db`"
      ],
      "correct": 3,
      "explanation": "`:children` makes a group of groups. Hosts in `app` and `db` are also in `backend`, and get `group_vars/backend` too."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Modules",
      "assessmentArea": "fundamentals",
      "source": "01-inventory-adhoc/README.md",
      "prompt": "`command` and `shell` report `CHANGED` on every run, even for read-only commands like `uptime`.",
      "correct": true,
      "explanation": "Ansible cannot know what an arbitrary command did, so it assumes it changed something. In playbooks, add `changed_when` to tell it."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Modules",
      "assessmentArea": "fundamentals",
      "source": "01-inventory-adhoc/README.md",
      "prompt": "When do you need `shell` instead of `command`?",
      "options": [
        "Never: `shell` is deprecated",
        "Whenever the command needs root",
        "When the command uses shell features such as pipes, redirection or `$VARIABLES`",
        "When the command takes longer than 10 seconds"
      ],
      "correct": 2,
      "explanation": "`command` runs the program directly, without a shell, which avoids quoting and injection surprises. Use `shell` only when you need the shell."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "core": true,
      "category": "become",
      "assessmentArea": "fundamentals",
      "source": "01-inventory-adhoc/README.md",
      "prompt": "Write the ad-hoc command that installs the package `tree` on the `app` group, using `sudo`.",
      "placeholder": "ansible app ...",
      "acceptedAnswers": [
        "ansible app -b -m apt -a 'name=tree'",
        "ansible app -b -m apt -a \"name=tree\"",
        "ansible app -m apt -a 'name=tree' -b",
        "ansible app -b -m ansible.builtin.apt -a 'name=tree'",
        "ansible app --become -m apt -a 'name=tree'",
        "ansible app -b -m apt -a 'name=tree state=present'"
      ],
      "canonicalAnswer": "ansible app -b -m apt -a 'name=tree'",
      "hint": "-b, -m and -a",
      "explanation": "`-b` (become) runs the module as root via sudo. Run it twice: the second run reports `SUCCESS` without changes, which is idempotence."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Check mode",
      "assessmentArea": "fundamentals",
      "source": "01-inventory-adhoc/README.md",
      "prompt": "What do `--check --diff` do together?",
      "options": [
        "Apply the change and show a diff afterwards",
        "Validate the YAML syntax only",
        "Predict the changes without making them, and show the line-by-line differences for files",
        "Compare two inventories"
      ],
      "correct": 2,
      "explanation": "Check mode is a dry run; diff shows what would change inside files. Together they are Ansible's closest thing to a plan."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Reading a command",
      "assessmentArea": "fundamentals",
      "source": "01-inventory-adhoc/README.md",
      "prompt": "In `ansible app -b -m apt -a 'name=tree state=present'`, match each part with the question it answers:",
      "pairs": [
        {
          "left": "`app`",
          "right": "Where: which servers?"
        },
        {
          "left": "`-b`",
          "right": "As who: as root?"
        },
        {
          "left": "`-m apt`",
          "right": "Which tool?"
        },
        {
          "left": "`-a 'name=tree state=present'`",
          "right": "With which details?"
        }
      ],
      "explanation": "Every Ansible command can be split this way. Read aloud: on the app servers, as root, use apt to make sure tree is present."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Idempotence",
      "assessmentArea": "fundamentals",
      "source": "01-inventory-adhoc/README.md",
      "prompt": "`tree` is already installed and you run the same `apt` command with `state=present` again. What does Ansible report?",
      "options": [
        "`CHANGED`, because it installs the package again",
        "`SUCCESS` with `\"changed\": false`, because there is nothing to do",
        "`FAILED`, because the package already exists",
        "`UNREACHABLE`, because apt is busy"
      ],
      "correct": 1,
      "explanation": "`state=present` means \"tree is installed\", not \"install tree\". If that is already true, Ansible does nothing."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "become",
      "assessmentArea": "fundamentals",
      "source": "01-inventory-adhoc/README.md",
      "prompt": "You run the `apt` module without `-b` and get `Permission denied`. Why?",
      "options": [
        "The SSH key is wrong",
        "The package does not exist",
        "The server is switched off",
        "Installing software needs root, and `-b` is what asks for it"
      ],
      "correct": 3,
      "explanation": "`-b` (become) works like `sudo`. A wrong key or a stopped server would show `UNREACHABLE` instead."
    }
  ]
});
