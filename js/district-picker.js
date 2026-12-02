/** The form select owns the value; the listbox adds the storefront presentation. */
export function initDistrictPicker(select) {
  const field = select.parentElement;
  const trigger = field.querySelector('[role="combobox"]');
  const popup = field.querySelector(".district-popup");
  const list = popup.querySelector('[role="listbox"]');
  const dialog = field.closest("dialog");
  const form = select.form;
  const options = [];
  let active = -1;
  let search = "";
  let searchTime = 0;

  for (const group of select.querySelectorAll("optgroup")) {
    const section = document.createElement("div");
    section.setAttribute("role", "group");
    const heading = document.createElement("div");
    heading.className = "district-region";
    heading.id = `district-region-${options.length}`;
    heading.textContent = group.label;
    section.setAttribute("aria-labelledby", heading.id);
    section.append(heading);
    for (const item of group.children) {
      const option = document.createElement("div");
      option.id = "district-option-" + item.value;
      option.dataset.value = item.value;
      option.setAttribute("role", "option");
      option.textContent = item.label;
      options.push(option);
      section.append(option);
    }
    list.append(section);
  }

  function sync() {
    trigger.textContent = select.selectedOptions[0].label;
    for (const option of options) {
      option.setAttribute("aria-selected", String(option.dataset.value === select.value));
    }
  }

  function highlight(index) {
    if (active >= 0) options[active].classList.remove("is-active");
    active = Math.max(0, Math.min(options.length - 1, index));
    const option = options[active];
    option.classList.add("is-active");
    trigger.setAttribute("aria-activedescendant", option.id);
    const bounds = list.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    if (row.top < bounds.top) list.scrollTop += row.top - bounds.top;
    else if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
  }

  function place() {
    const button = trigger.getBoundingClientRect();
    const bounds = form.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = Math.max(bounds.top, viewport?.offsetTop ?? 0);
    const bottom = Math.min(bounds.bottom, viewport ? viewport.offsetTop + viewport.height : innerHeight);
    if (button.bottom <= top || button.top >= bottom) { close(); return; }
    const below = bottom - button.bottom - 8;
    const above = button.top - top - 8;
    const flip = below < 320 && above > below;
    popup.classList.toggle("opens-above", flip);
    popup.style.setProperty("--list-height", Math.max(0, Math.min(320, flip ? above : below)) + "px");
  }

  function open() {
    if (!popup.inert) return;
    popup.inert = false;
    trigger.setAttribute("aria-expanded", "true");
    place();
    if (!popup.inert) highlight(options.findIndex(option => option.dataset.value === select.value));
  }

  function close() {
    popup.inert = true;
    trigger.setAttribute("aria-expanded", "false");
    trigger.removeAttribute("aria-activedescendant");
    search = "";
    searchTime = 0;
  }

  function choose(option) {
    if (select.value !== option.dataset.value) {
      select.value = option.dataset.value;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    close();
  }

  trigger.addEventListener("click", () => popup.inert ? open() : close());
  // Keep combobox focus on a mouse click or synthesized tap, without blocking touch scrolling.
  list.addEventListener("mousedown", event => event.preventDefault());
  list.addEventListener("click", event => {
    const option = event.target.closest('[role="option"]');
    if (option) { choose(option); trigger.focus({ preventScroll: true }); }
  });
  trigger.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey) return;
    const key = event.key;
    const wasOpen = !popup.inert;
    if (key === "Tab") {
      if (wasOpen) choose(options[active]);
      return;
    }
    if (key === "Escape") {
      if (!wasOpen) return;
      close();
      event.stopPropagation();
    } else if (key === "Enter" || key === " ") {
      if (wasOpen) choose(options[active]); else open();
    } else if (["ArrowUp", "ArrowDown", "Home", "End"].includes(key)) {
      open();
      if (key === "Home") highlight(0);
      else if (key === "End") highlight(options.length - 1);
      else if (wasOpen) highlight(active + (key === "ArrowDown" ? 1 : -1));
    } else if (key.length === 1 && !event.altKey) {
      open();
      const now = performance.now();
      const letter = key.toLowerCase();
      search = now - searchTime < 700 && search !== letter ? search + letter : letter;
      searchTime = now;
      const start = search.length === 1 ? active + 1 : active;
      for (let offset = 0; offset < options.length; offset++) {
        const index = (start + offset) % options.length;
        if (options[index].textContent.toLowerCase().startsWith(search)) { highlight(index); break; }
      }
    } else return;
    event.preventDefault();
  });

  function dismissOutside(event) {
    if (!popup.inert && !field.contains(event.target)) close();
  }
  document.addEventListener("pointerdown", dismissOutside);
  document.addEventListener("focusin", event => {
    // A modal can briefly take focus between touchend and the option's click.
    if (event.target !== dialog) dismissOutside(event);
  });
  dialog.addEventListener("cancel", event => {
    if (!popup.inert) { event.preventDefault(); close(); }
  });
  dialog.addEventListener("close", close);
  const reposition = () => { if (!popup.inert) place(); };
  form.addEventListener("scroll", reposition, { passive: true });
  new ResizeObserver(reposition).observe(form);
  window.visualViewport?.addEventListener("resize", reposition);
  select.addEventListener("change", sync);
  form.addEventListener("reset", () => { close(); queueMicrotask(sync); });

  select.labels[0].htmlFor = trigger.id;
  select.hidden = true;
  trigger.hidden = false;
  sync();
}
