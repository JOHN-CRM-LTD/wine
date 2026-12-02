/** Native scrolling drives each overlay, including touch momentum and keyboard scrolling. */
function attachScrollbar(port, isPage = false) {
  const frame = isPage ? document.body : port.parentElement;
  const rail = document.createElement("div");
  rail.className = isPage ? "scroll-rail page-rail" : "scroll-rail";
  rail.setAttribute("aria-hidden", "true");
  const thumb = document.createElement("div");
  thumb.className = "scroll-thumb";
  rail.append(thumb);
  frame.append(rail);
  port.classList.add("has-scroll-rail");

  let idleTimer;
  let frameId = 0;
  let drag = null;
  let travel = 0;
  let range = 0;

  function measure() {
    frameId = 0;
    const height = rail.clientHeight;
    range = port.scrollHeight - port.clientHeight;
    thumb.hidden = range <= 1 || height < 1;
    if (thumb.hidden) return;
    const size = Math.min(height, Math.max(24, height * port.clientHeight / port.scrollHeight));
    travel = height - size;
    const position = travel * Math.min(1, Math.max(0, port.scrollTop / range));
    thumb.style.height = size + "px";
    thumb.style.transform = `translateY(${position}px)`;
  }
  function scheduleMeasure() {
    if (!frameId) frameId = requestAnimationFrame(measure);
  }
  function reveal() {
    rail.classList.add("is-scrolling");
    clearTimeout(idleTimer);
    if (!drag) idleTimer = setTimeout(() => rail.classList.remove("is-scrolling"), 800);
  }
  const scrollTarget = isPage ? window : port;
  scrollTarget.addEventListener("scroll", () => { scheduleMeasure(); reveal(); }, { passive: true });

  // The thumb is beside its scrollport. Route wheel input over it to the same content.
  thumb.addEventListener("wheel", event => {
    if (event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    const units = [1, 16, port.clientHeight];
    port.scrollBy({ top: event.deltaY * units[event.deltaMode], behavior: "instant" });
  }, { passive: false });

  thumb.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    measure();
    if (!travel || !range) return;
    drag = { y: event.clientY, top: port.scrollTop, pointerId: event.pointerId };
    thumb.setPointerCapture(event.pointerId);
    reveal();
  });
  thumb.addEventListener("pointermove", event => {
    if (drag?.pointerId !== event.pointerId || !travel) return;
    port.scrollTo({ top: drag.top + (event.clientY - drag.y) * range / travel, behavior: "instant" });
  });
  thumb.addEventListener("lostpointercapture", () => { drag = null; reveal(); });

  const sizeObserver = new ResizeObserver(scheduleMeasure);
  sizeObserver.observe(port);
  if (isPage) sizeObserver.observe(document.body);
  else {
    // Cart contents and checkout steps can change without resizing their viewport.
    const contentObserver = new MutationObserver(scheduleMeasure);
    contentObserver.observe(port, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    port.addEventListener("load", scheduleMeasure, true);
  }
  measure();
}

export function initScrollbars() {
  attachScrollbar(document.scrollingElement, true);
  document.querySelectorAll("[data-scrollport]").forEach(port => attachScrollbar(port));
}
