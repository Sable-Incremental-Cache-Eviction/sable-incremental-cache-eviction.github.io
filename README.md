# Sable website

The project website for Sable: Incremental Cache Eviction for Modern vSwitches, served by GitHub Pages at https://sable-incremental-cache-eviction.github.io.

It is plain HTML, CSS, and JavaScript with no build step: GitHub Pages serves the files as they are (`.nojekyll` turns off Jekyll).

```
sable-incremental-cache-eviction.github.io/
├── index.html                      # Home: the problem, how Sable works, results, workloads, repositories
├── getting-started.html            # Quick start with the artifact
├── installation.html               # System packages, Rust, conda, and the environments
├── experiments.html                # End-to-end evaluation, benchmarks, plotting, and the OVS baseline
├── how-it-works.html               # The megaflow cache, revalidation, and Sable's circuits
├── references.html                 # Publication, citation, team, and related work
├── assets/
│   ├── css/style.css               # The one stylesheet
│   ├── js/grains.js                # The hero: the title and the δs drawn as grains that scatter around the pointer
│   ├── js/scene.js                 # The cache card: its tilt and its random evictions
│   └── img/                        # The delta logo, the favicons, and the results figure
├── references/                     # The design references the hero is based on
└── .nojekyll
```

To preview locally, open `index.html` in a browser, or run `python3 -m http.server` and visit http://localhost:8000.
