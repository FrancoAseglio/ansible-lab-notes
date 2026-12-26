window.Quiz.questionData.push({
  "id": "templates-handlers",
  "title": "Templates and handlers",
  "short": "Templates & handlers",
  "description": "Lab 4: Jinja2 templates, validate and backup, handlers and flush_handlers, an nginx load balancer.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Templates",
      "assessmentArea": "fundamentals",
      "source": "04-templates-handlers/README.md",
      "prompt": "Templates are rendered on the managed server, using the Jinja2 installed there.",
      "correct": false,
      "explanation": "Rendering happens on the control node, once per host, with that host's variables and facts. Only the finished file is copied to the server."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Handlers",
      "assessmentArea": "fundamentals",
      "source": "04-templates-handlers/README.md",
      "prompt": "Three tasks in a play notify the same handler, and two of them report `changed`. When and how often does the handler run?",
      "options": [
        "Once, at the end of the play (or at `meta: flush_handlers`)",
        "Never, unless it is called explicitly",
        "Three times, right after each task",
        "Twice, right after each changed task"
      ],
      "correct": 0,
      "explanation": "Handlers run once per play, after the tasks, and only if at least one notifying task changed something."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "core": true,
      "category": "Handlers",
      "assessmentArea": "repo-recall",
      "source": "04-templates-handlers/README.md",
      "prompt": "On a second run of Lab 4's `site.yml` with nothing changed, `RUNNING HANDLER [Reload nginx]` does not appear.",
      "correct": true,
      "explanation": "No change, no notification, no handler. A reload on every run would be a sign that a task is not idempotent."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "validate",
      "assessmentArea": "artifact-application",
      "source": "04-templates-handlers/site.yml",
      "prompt": "What does `validate: nginx -t -c %s` do on a template task?",
      "options": [
        "Renders the file to a temporary path, runs `nginx -t` on it, and only replaces the real file if the test passes",
        "Checks the Jinja2 syntax on the control node",
        "Restarts nginx if the test fails",
        "Tests the configuration after nginx is reloaded"
      ],
      "correct": 0,
      "explanation": "`%s` is the temporary file. In Lab 4 a broken directive fails the task while the site keeps answering 200 with the old configuration."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Handlers",
      "assessmentArea": "fundamentals",
      "source": "04-templates-handlers/README.md",
      "prompt": "Why does Lab 4 call `meta: flush_handlers` before checking the site with `uri`?",
      "options": [
        "Because `uri` cannot run while handlers are pending",
        "To run the handlers on every host at once",
        "To clear the handler list so it does not run",
        "So the reload happens now, and the check tests the new configuration in the same run"
      ],
      "correct": 3,
      "explanation": "Without it the reload would happen at the end of the play, after the check, which would then test the old configuration."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "category": "Services",
      "assessmentArea": "fundamentals",
      "source": "04-templates-handlers/README.md",
      "prompt": "Match each service state with what it does to nginx:",
      "pairs": [
        {
          "left": "`reloaded`",
          "right": "Re-reads the configuration without dropping connections"
        },
        {
          "left": "`restarted`",
          "right": "Stops and starts the process"
        },
        {
          "left": "`started`",
          "right": "Starts it only if it is not running"
        }
      ],
      "explanation": "Prefer `reloaded` for configuration changes when the service supports it; `restarted` is for binary upgrades or settings that need a new process."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "category": "Templates",
      "assessmentArea": "artifact-application",
      "source": "04-templates-handlers/templates/nginx-lb.conf.j2",
      "prompt": "Write the Jinja2 part of an nginx config: an `upstream backends` block with one `server <host>:80;` line for every host in the `app` group.",
      "placeholder": "upstream backends {\n  ...\n}",
      "checks": [
        {
          "label": "Declares the upstream",
          "pattern": "upstream\\s+backends\\s*\\{"
        },
        {
          "label": "Loops over the app group",
          "pattern": "\\{%-?\\s*for\\s+(\\w+)\\s+in\\s+groups\\[\\s*['\"]app['\"]\\s*\\]"
        },
        {
          "label": "Writes one server line per host",
          "pattern": "server\\s+\\{\\{\\s*\\w+\\s*\\}\\}:80;"
        },
        {
          "label": "Closes the loop",
          "pattern": "\\{%-?\\s*endfor\\s*-?%\\}"
        }
      ],
      "canonicalAnswer": "upstream backends {\n{% for host in groups['app'] %}\n    server {{ host }}:80;\n{% endfor %}\n}",
      "explanation": "`groups['app']` is the list of host names in the group. Add a host to the inventory and the next run adds its line and reloads nginx."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Templates",
      "assessmentArea": "fundamentals",
      "source": "04-templates-handlers/README.md",
      "prompt": "What is the difference between the `copy` and `template` modules?",
      "options": [
        "`copy` works on one server, `template` on many",
        "`template` fills in the blanks for each server before sending the file; `copy` sends it as it is",
        "`template` is only for HTML pages",
        "`copy` needs root and `template` does not"
      ],
      "correct": 1,
      "explanation": "That is why one template can give `app1` and `app2` a different page."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Handlers",
      "assessmentArea": "fundamentals",
      "source": "04-templates-handlers/README.md",
      "prompt": "`notify: Reload nginx` is on the template task. When is nginx reloaded?",
      "options": [
        "On every run",
        "Only if the task failed",
        "Only if the task changed the file",
        "Only on the first run"
      ],
      "correct": 2,
      "explanation": "A handler is like a doorbell: it answers only when somebody rings, and only a changed task rings."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Jinja2",
      "assessmentArea": "artifact-application",
      "source": "04-templates-handlers/README.md",
      "prompt": "Match each piece of a template with what it does:",
      "pairs": [
        {
          "left": "`{{ site_title }}`",
          "right": "Writes a value"
        },
        {
          "left": "`{% if ... %}`",
          "right": "Keeps a part only if something is true"
        },
        {
          "left": "`{% for ... %}`",
          "right": "Repeats a part for each element"
        },
        {
          "left": "`{# ... #}`",
          "right": "Is a note that is never copied"
        }
      ],
      "explanation": "`{{ }}` prints something, `{% %}` decides something, and `{# #}` is a comment."
    }
  ]
});
