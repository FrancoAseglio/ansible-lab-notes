window.Quiz.questionData.push({
  "id": "fundamentals",
  "title": "Ansible fundamentals",
  "short": "Fundamentals",
  "description": "Control node and managed nodes, agentless SSH, modules, idempotence and the YAML building blocks.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Easy",
      "core": true,
      "category": "Architecture",
      "assessmentArea": "fundamentals",
      "prompt": "Ansible is agentless: the managed servers need SSH and Python, but no Ansible software or daemon.",
      "correct": true,
      "explanation": "The control node copies each module over SSH, runs it with the server's Python and removes it. Nothing stays running on the server."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Vocabulary",
      "assessmentArea": "fundamentals",
      "prompt": "Match each term with its meaning:",
      "pairs": [
        {
          "left": "Control node",
          "right": "The machine where you run ansible and ansible-playbook"
        },
        {
          "left": "Managed node",
          "right": "A server Ansible configures"
        },
        {
          "left": "Inventory",
          "right": "The list of managed nodes and their groups"
        },
        {
          "left": "Module",
          "right": "A unit of work, such as apt, copy or service"
        },
        {
          "left": "Playbook",
          "right": "A YAML file of plays, each mapping hosts to tasks"
        }
      ],
      "explanation": "These five words cover almost every Ansible conversation."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Idempotence",
      "assessmentArea": "fundamentals",
      "prompt": "What does it mean that a well-written playbook is idempotent?",
      "options": [
        "Running it again on an already configured server changes nothing and reports `changed=0`",
        "It can be undone with a single command",
        "It never fails",
        "It runs on every host at the same time"
      ],
      "correct": 0,
      "explanation": "Modules check the current state first and only act when it differs. That is what makes re-running safe, and what fixes drift."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "State",
      "assessmentArea": "fundamentals",
      "source": "02-first-playbook/README.md",
      "prompt": "Like Terraform, Ansible keeps a state file that records what it configured on each server.",
      "correct": false,
      "explanation": "Ansible has no state. Each run asks the server how it is now and changes what does not match. Things you stop managing are simply left as they are."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Modules",
      "assessmentArea": "fundamentals",
      "prompt": "Why should tasks use the fully qualified name, such as `ansible.builtin.copy`, instead of `copy`?",
      "options": [
        "It makes the task run faster",
        "A short name could resolve to a module with the same name from another collection",
        "Only fully qualified modules support check mode",
        "Short names are no longer accepted by ansible-core"
      ],
      "correct": 1,
      "explanation": "FQCNs make it unambiguous which collection's module runs. ansible-lint's `fqcn` rule enforces it."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "core": true,
      "category": "Ad-hoc",
      "assessmentArea": "fundamentals",
      "prompt": "Write the ad-hoc command that checks that Ansible can log in and run Python on every host in the inventory.",
      "placeholder": "ansible ...",
      "acceptedAnswers": [
        "ansible all -m ping",
        "ansible all -m ansible.builtin.ping",
        "ansible -m ping all"
      ],
      "canonicalAnswer": "ansible all -m ping",
      "explanation": "`ping` is not ICMP: it logs in over SSH and runs a tiny module that answers `pong`."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "Recap",
      "assessmentArea": "fundamentals",
      "prompt": "Match each PLAY RECAP counter with its meaning:",
      "pairs": [
        {
          "left": "`ok`",
          "right": "Tasks that ran and found nothing to change (or changed something)"
        },
        {
          "left": "`changed`",
          "right": "Tasks that modified the server"
        },
        {
          "left": "`unreachable`",
          "right": "Ansible could not connect to the host"
        },
        {
          "left": "`skipped`",
          "right": "Tasks whose `when` condition was false"
        },
        {
          "left": "`rescued`",
          "right": "Failures handled by a `rescue` section"
        }
      ],
      "explanation": "Predicting the recap before a run, and expecting `changed=0` on the second one, is the habit every lab builds."
    }
  ]
});
