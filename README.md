# CS6795Final
Modeling the effects of interface complexity on cognitive processing.
This is a rule based model of how a user might navigate an account dashboard. 
##
1. Keep index.html, style.css, script.js in the same folder
2. open index.html in the web browser. NO INSTALLATION needed

##
Single run: Choose a task, label, and click run simulation
Shuffle menu: Change order of options
Run Evaluation: runs all 2000 simulations. (5 tasks x 100 menu orders x 4 conditions) and shows the results.

## Model rules
- Examines options one at a time.
- Immediately selects an option with an association strength of 0.7 or higher.
- Otherwise selects the strongest of the last 4 options examined, if it is at least 0.3.
- Backtracks from wrong choices and does not retry them.
- Fails if no plausible option remains at the main menu.

## Files
- `index.html`: page layout
- `style.css`: appearance
- `script.js`: menus, tasks, association strengths, model, and evaluation

## Limitations
Association strengths and rules were manually assigned. No human participants were involved, so results describe model behavior, not measured human cognition.
