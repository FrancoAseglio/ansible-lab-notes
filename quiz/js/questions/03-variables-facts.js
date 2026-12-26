window.Quiz.questionData.push({
  "id": "variables-facts",
  "title": "Variables and facts",
  "short": "Variables & facts",
  "description": "Lab 3: group_vars and host_vars, precedence, facts, register, set_fact, hostvars and custom facts.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Precedence",
      "assessmentArea": "repo-recall",
      "source": "03-variables-facts/README.md",
      "prompt": "`app_port` is 3000 in `group_vars/all.yml`, 3100 in `group_vars/app.yml` and 3200 in `host_vars/app2.yml`. Match each host with the value it gets:",
      "pairs": [
        {
          "left": "lb1",
          "right": "3000"
        },
        {
          "left": "app1",
          "right": "3100"
        },
        {
          "left": "app2",
          "right": "3200"
        }
      ],
      "explanation": "More specific wins: `all` < a named group < the host. Play vars and `-e` beat all of them."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Precedence",
      "assessmentArea": "fundamentals",
      "source": "03-variables-facts/README.md",
      "prompt": "Which source of a variable always wins?",
      "options": [
        "Extra vars: `-e` on the command line",
        "`host_vars`",
        "Role `defaults`",
        "Play `vars:`"
      ],
      "correct": 0,
      "explanation": "Extra vars beat everything. That is also why they should be rare: a value passed once with `-e` is not in the code, and the next run without it gives a different result."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "category": "Facts",
      "assessmentArea": "fundamentals",
      "source": "03-variables-facts/README.md",
      "prompt": "Write the ad-hoc command that shows only the `ansible_distribution*` facts of `app1`.",
      "placeholder": "ansible app1 ...",
      "acceptedAnswers": [
        "ansible app1 -m setup -a 'filter=ansible_distribution*'",
        "ansible app1 -m setup -a \"filter=ansible_distribution*\"",
        "ansible app1 -m ansible.builtin.setup -a 'filter=ansible_distribution*'"
      ],
      "canonicalAnswer": "ansible app1 -m setup -a 'filter=ansible_distribution*'",
      "explanation": "`setup` is the module behind \"Gathering Facts\". In playbooks, read the same data as `ansible_facts['distribution']`."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "register",
      "assessmentArea": "artifact-application",
      "source": "03-variables-facts/facts.yml",
      "prompt": "Why does this task have `changed_when: false`?",
      "code": "- name: Run a command and keep its result\n  ansible.builtin.command: df -h /\n  register: disk\n  changed_when: false",
      "options": [
        "Because it only reads; without it, `command` would report `changed` on every run",
        "To skip the task in check mode",
        "To hide the output",
        "So the result is not saved in `kernel`"
      ],
      "correct": 0,
      "explanation": "`register` saves the result (`disk.stdout_lines`); `changed_when: false` keeps the recap honest so the second run is `changed=0`."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "hostvars",
      "assessmentArea": "repo-recall",
      "source": "03-variables-facts/README.md",
      "prompt": "`config.yml` writes db1's IP address into `app.env` with `hostvars['db1']...`. Why does `ansible-playbook config.yml --limit app` fail?",
      "options": [
        "`hostvars` only works inside roles",
        "`--limit` cannot be used with templates",
        "db1 is unreachable from the app servers",
        "With the limit, no task runs on db1, so its facts were never gathered and the value is undefined"
      ],
      "correct": 3,
      "explanation": "`hostvars` can only show facts that were gathered in this run (or cached). Include the hosts you read from, or enable a fact cache."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Custom facts",
      "assessmentArea": "fundamentals",
      "source": "03-variables-facts/README.md",
      "prompt": "A file such as `/etc/ansible/facts.d/items.fact` on a managed host shows up in later runs under `ansible_local`.",
      "correct": true,
      "explanation": "Custom facts (INI or JSON, or an executable that prints JSON) let a server describe itself, for example its role or the version installed."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "category": "Variables",
      "assessmentArea": "fundamentals",
      "source": "03-variables-facts/README.md",
      "prompt": "Where does Ansible look for `group_vars/` and `host_vars/` folders?",
      "options": [
        "In the home folder of the remote user",
        "In the `roles/` folder",
        "Only in `/etc/ansible/`",
        "Next to the inventory file, and next to the playbook"
      ],
      "correct": 3,
      "explanation": "Both locations are read automatically, with a file (or folder) named after the group or host. No `include` is needed."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Where values live",
      "assessmentArea": "fundamentals",
      "source": "03-variables-facts/README.md",
      "prompt": "Match each file with the servers that get its values:",
      "pairs": [
        {
          "left": "`group_vars/all.yml`",
          "right": "Every server"
        },
        {
          "left": "`group_vars/app.yml`",
          "right": "The servers in the group `app`"
        },
        {
          "left": "`host_vars/app2.yml`",
          "right": "Only the server `app2`"
        }
      ],
      "explanation": "The file name does the work. Ansible loads these files by itself, and the closest value wins."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Facts",
      "assessmentArea": "fundamentals",
      "source": "03-variables-facts/README.md",
      "prompt": "A playbook uses `ansible_facts['default_ipv4']['address']`. Where does this value come from?",
      "options": [
        "You write it in `group_vars/all.yml`",
        "It is the address in your inventory",
        "Ansible Galaxy provides it",
        "Ansible collects it from the server during Gathering Facts"
      ],
      "correct": 3,
      "explanation": "Facts are values Ansible discovers by itself, such as the IP address, the system version or the memory."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "register",
      "assessmentArea": "fundamentals",
      "source": "03-variables-facts/README.md",
      "prompt": "What does `register: disk` do on a task?",
      "options": [
        "Saves the result of the task in a variable called `disk`",
        "Writes the result to the disk of the server",
        "Runs the task only if a disk is present",
        "Gives the task the name `disk`"
      ],
      "correct": 0,
      "explanation": "A later task can then use parts of it, such as `disk.stdout_lines[0]`, the first line of the output."
    }
  ]
});
