window.Quiz.questionData.push({
  "id": "roles-collections",
  "title": "Roles and collections",
  "short": "Roles & collections",
  "description": "Lab 6: role layout, defaults vs vars, dependencies, and collections pinned per project.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Role layout",
      "assessmentArea": "fundamentals",
      "source": "06-roles-collections/README.md",
      "prompt": "Match each role folder with what goes in it:",
      "pairs": [
        {
          "left": "`tasks/main.yml`",
          "right": "The role's tasks"
        },
        {
          "left": "`handlers/main.yml`",
          "right": "Handlers the tasks notify"
        },
        {
          "left": "`defaults/main.yml`",
          "right": "Settings meant to be overridden"
        },
        {
          "left": "`templates/`",
          "right": "Jinja2 files for the template module"
        },
        {
          "left": "`meta/main.yml`",
          "right": "Dependencies and Galaxy information"
        }
      ],
      "explanation": "Ansible finds each part by convention, so `template: src: x.j2` needs no path inside a role."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Role variables",
      "assessmentArea": "fundamentals",
      "source": "06-roles-collections/README.md",
      "prompt": "What is the difference between a role's `defaults/` and `vars/`?",
      "options": [
        "`defaults` are for strings, `vars` for lists",
        "`vars` are only read in check mode",
        "None, they are merged",
        "`defaults` have the lowest precedence and are meant to be overridden; `vars` are high precedence and meant to stay fixed"
      ],
      "correct": 3,
      "explanation": "Lab 6 overrides `common_timezone` from `group_vars/all.yml`. That works because the role sets it in `defaults`."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Dependencies",
      "assessmentArea": "repo-recall",
      "source": "06-roles-collections/README.md",
      "prompt": "In Lab 6, `web_page` and `load_balancer` both list `nginx` as a dependency, so nginx is installed before either of them runs.",
      "correct": true,
      "explanation": "Dependencies in `meta/main.yml` run first, and only once per play with the same parameters."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Collections",
      "assessmentArea": "repo-recall",
      "source": "06-roles-collections/README.md",
      "prompt": "Write the command that installs the collections listed in `requirements.yml` into the project's `./collections` folder.",
      "placeholder": "ansible-galaxy ...",
      "acceptedAnswers": [
        "ansible-galaxy collection install -r requirements.yml -p ./collections",
        "ansible-galaxy collection install -r requirements.yml -p collections",
        "ansible-galaxy collection install -r requirements.yml -p collections/",
        "ansible-galaxy collection install -r requirements.yml --collections-path ./collections"
      ],
      "canonicalAnswer": "ansible-galaxy collection install -r requirements.yml -p ./collections",
      "explanation": "A pinned version per project means an upgrade of the system-wide `ansible` package cannot change how this project behaves."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Collections",
      "assessmentArea": "repo-recall",
      "source": "06-roles-collections/ansible.cfg",
      "prompt": "Two copies of `community.general` are installed: one bundled with the `ansible` package and one in `./collections`. How does Lab 6 make Ansible use the project's copy?",
      "options": [
        "With `collections_path = ./collections:...` in `ansible.cfg`, which puts the project folder first",
        "By writing the version in every task",
        "Ansible always picks the newest version",
        "By deleting the bundled copy"
      ],
      "correct": 0,
      "explanation": "The first match on the path wins. `-vvv` shows the path each module was loaded from, which is how the lab proves it."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Reuse",
      "assessmentArea": "fundamentals",
      "source": "06-roles-collections/README.md",
      "prompt": "What is the main difference between `import_role` and `include_role`?",
      "options": [
        "`include_role` runs the role on every host in the inventory",
        "They are the same; `include_role` is the old name",
        "`import_role` is static (processed when the playbook is read); `include_role` is dynamic (evaluated when the task runs, so it can be looped or conditional)",
        "`import_role` only works with Galaxy roles"
      ],
      "correct": 2,
      "explanation": "Static imports show their tasks in `--list-tasks` and accept tags normally; dynamic includes can use `loop` and variables computed at run time."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "core": true,
      "category": "Roles",
      "assessmentArea": "fundamentals",
      "source": "06-roles-collections/README.md",
      "prompt": "Moving tasks from a playbook into a role changes what happens on the servers.",
      "correct": false,
      "explanation": "Roles only change how your files are organised. The same tasks run, with the same result."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Defaults",
      "assessmentArea": "fundamentals",
      "source": "06-roles-collections/README.md",
      "prompt": "A role has `common_timezone: UTC` in `defaults/main.yml`. Your project needs `Europe/Rome`. What is the best way?",
      "options": [
        "Edit the default inside the role",
        "Copy the role and give it a new name",
        "Set `common_timezone: Europe/Rome` in `group_vars/all.yml`",
        "Change the time zone by hand after each run"
      ],
      "correct": 2,
      "explanation": "Defaults are the weakest values, so your project can override them without touching the role. Other projects can then keep using it."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Pinning",
      "assessmentArea": "fundamentals",
      "source": "06-roles-collections/README.md",
      "prompt": "Why does `requirements.yml` ask for an exact version of a collection?",
      "options": [
        "So that everyone gets the same version, today and next month",
        "Because Galaxy refuses requests without a version",
        "To make the download faster",
        "Because old versions are more secure"
      ],
      "correct": 0,
      "explanation": "Without a pinned version, the same playbook could behave differently after a new release."
    }
  ]
});
