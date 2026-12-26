window.Quiz.questionData.push({
  "id": "dynamic-inventory",
  "title": "Dynamic inventory",
  "short": "Dynamic inventory",
  "description": "Lab 9: the docker_containers plugin, filters, keyed_groups, compose, and servers joining by themselves.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Inventory plugins",
      "assessmentArea": "fundamentals",
      "source": "09-dynamic-inventory/README.md",
      "prompt": "When does an inventory plugin such as `community.docker.docker_containers` read the list of servers?",
      "options": [
        "Every 60 seconds in the background",
        "Once, when the plugin is installed",
        "Every time Ansible starts, by calling the API (Docker here, a cloud API elsewhere)",
        "Only when you run `ansible-inventory --refresh`"
      ],
      "correct": 2,
      "explanation": "That is what keeps it current. A cache can be enabled to save API calls, at the cost of possibly stale data."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "Plugin options",
      "assessmentArea": "fundamentals",
      "source": "09-dynamic-inventory/inventory/docker.yml",
      "prompt": "Match each plugin option with what it does:",
      "pairs": [
        {
          "left": "`filters`",
          "right": "Include or exclude hosts, first matching rule wins"
        },
        {
          "left": "`keyed_groups`",
          "right": "One group per value of an expression"
        },
        {
          "left": "`groups`",
          "right": "A group from a true/false condition"
        },
        {
          "left": "`compose`",
          "right": "New host variables from expressions"
        }
      ],
      "explanation": "These four options are shared by almost every inventory plugin, including the AWS, Azure and GCP ones."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Plugin options",
      "assessmentArea": "repo-recall",
      "source": "09-dynamic-inventory/inventory/docker.yml",
      "prompt": "In Lab 9, how do the containers end up in the groups `lb`, `app` and `db`?",
      "options": [
        "From the image name",
        "From the container names, with a regular expression",
        "From `keyed_groups` on the `lab.role` Docker label",
        "From `groups.ini`, which lists every host"
      ],
      "correct": 2,
      "explanation": "`key: docker_config.Labels['lab.role']` with an empty prefix and separator turns `lab.role=app` into group `app`. In AWS it would be a tag."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Connections",
      "assessmentArea": "repo-recall",
      "source": "09-dynamic-inventory/inventory/docker.yml",
      "prompt": "With `connection_type: ssh`, the plugin looks up which host port Docker mapped to port 22 of each container, so no port is hard-coded.",
      "correct": true,
      "explanation": "`ansible-inventory --host app1` shows `ansible_ssh_host: 127.0.0.1` and `ansible_ssh_port: \"2202\"`, read from Docker."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Scaling",
      "assessmentArea": "repo-recall",
      "source": "09-dynamic-inventory/README.md",
      "prompt": "In Lab 9 you start `app3` with `--label lab.role=app` and run `site.yml` again. What happens?",
      "options": [
        "The playbook fails because app3 is unknown",
        "Only the load balancer changes",
        "Nothing, until you add app3 to `groups.ini`",
        "app3 is configured and the load balancer gets a new `server app3:80;` line, with no inventory edit"
      ],
      "correct": 3,
      "explanation": "The template loops over `groups['app']`, so the upstream list is as current as the inventory."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Risks",
      "assessmentArea": "fundamentals",
      "source": "09-dynamic-inventory/README.md",
      "prompt": "With a dynamic inventory, a server that was stopped by mistake shows up as `unreachable` in the next run.",
      "correct": false,
      "explanation": "It silently disappears from the inventory. If that matters, assert the group size in a play, for example `groups['app'] | length >= 2`."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "core": true,
      "category": "Inspecting",
      "assessmentArea": "fundamentals",
      "source": "09-dynamic-inventory/README.md",
      "prompt": "Write the command that shows the groups and hosts of the configured inventory as a tree.",
      "placeholder": "ansible-inventory ...",
      "acceptedAnswers": [
        "ansible-inventory --graph"
      ],
      "canonicalAnswer": "ansible-inventory --graph",
      "explanation": "`--graph` shows the structure; `--host <name>` shows one host's variables; `--list` dumps everything as JSON."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Static and dynamic",
      "assessmentArea": "fundamentals",
      "source": "09-dynamic-inventory/README.md",
      "prompt": "Match each kind of inventory, or part of it, with its description:",
      "pairs": [
        {
          "left": "Static inventory",
          "right": "A list you write by hand"
        },
        {
          "left": "Dynamic inventory",
          "right": "A list looked up again on every run"
        },
        {
          "left": "Inventory plugin",
          "right": "The part of Ansible that asks Docker or AWS"
        },
        {
          "left": "Label",
          "right": "A mark on a container, used to choose its group"
        }
      ],
      "explanation": "When servers come and go, the list should come from the system that creates them."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "core": true,
      "category": "Same playbook",
      "assessmentArea": "fundamentals",
      "source": "09-dynamic-inventory/README.md",
      "prompt": "To use a dynamic inventory, you must rewrite the `hosts:` lines of your playbooks.",
      "correct": false,
      "explanation": "The playbook still says `hosts: app`. It does not know where the list of servers came from."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "A server leaves",
      "assessmentArea": "repo-recall",
      "source": "09-dynamic-inventory/README.md",
      "prompt": "You delete the container `app3`. What must you change in the inventory?",
      "options": [
        "Remove its line from `groups.ini`",
        "Remove its label from `docker.yml`",
        "Mark it as `absent`",
        "Nothing: it is no longer in the list on the next run"
      ],
      "correct": 3,
      "explanation": "Ansible asks Docker again on every run. Run `site.yml` once more, so the load balancer stops using it too."
    }
  ]
});
