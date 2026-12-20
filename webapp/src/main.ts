// Boot. The counter is a placeholder that shows the pattern every feature follows: state in one
// place, changed only by bus commands, which redraw; a widget's handler only dispatches, so a
// click and a script do exactly the same thing. Every clickable thing is an entity. Replace it.
import { command, dispatch } from "./bus";
import { installHooks, markReady, setStateFn } from "./dev/hooks";
import { applyTheme } from "./theme";
import "./style.css";

const state = { count: 0 };
const root = document.querySelector<HTMLElement>("#app")!;

command("counter.add", (c) => {
  state.count += (c.by as number | undefined) ?? 1;
  render();
  return state.count;
});

function render() {
  root.innerHTML = `<div class="panel">
    <p data-app="text:count">Count: ${state.count}</p>
    <button data-app="button:add">Add one</button>
    <p class="muted">Edit webapp/src/main.ts</p>
  </div>`;
  root.querySelector("[data-app='button:add']")!.addEventListener("click", () => dispatch({ cmd: "counter.add" }));
}

applyTheme();
installHooks();
setStateFn(() => ({ ...state }));
render();
markReady();
